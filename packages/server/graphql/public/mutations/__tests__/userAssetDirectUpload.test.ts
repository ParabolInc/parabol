import fs, {readFileSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {Readable} from 'node:stream'
import {addResolversToSchema} from '@graphql-tools/schema'
import {buildASTSchema, execute, Kind, parse} from 'graphql'
import {sign} from 'jsonwebtoken'
import AuthToken from '../../../../database/types/AuthToken'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import {verifyUserAssetUploadToken} from '../../../../fileStorage/directUploadToken'
import type {PartialPath} from '../../../../fileStorage/FileStoreManager'
import getFileStoreManager from '../../../../fileStorage/getFileStoreManager'
import type LocalFileStoreManager from '../../../../fileStorage/LocalFileStoreManager'
import {DirectUploadExistsError} from '../../../../fileStorage/LocalFileStoreManager'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import {updatePageAccessTable} from '../../../../postgres/updatePageAccessTable'
import {CipherId} from '../../../../utils/CipherId'
import getRedis from '../../../../utils/getRedis'
import {InMemoryRateLimiter} from '../../../../utils/rateLimiters/InMemoryRateLimiter'
import composeResolvers from '../../../composeResolvers'
import permissions from '../../permissions'
import createUserAssetUpload from '../createUserAssetUpload'
import finishUserAssetUpload from '../finishUserAssetUpload'

const pg = getKysely()
const parseTypeDefs = (name: string) =>
  parse(readFileSync(path.join(__dirname, `../../typeDefs/${name}.graphql`), 'utf8')).definitions
const uploadMutationNames = ['createUserAssetUpload', 'finishUserAssetUpload']
const uploadMutationTypes = parseTypeDefs('Mutation')
  .filter((definition) => definition.kind === Kind.OBJECT_TYPE_DEFINITION)
  .map((mutationType) => ({
    ...mutationType,
    fields: mutationType.fields?.filter((field) => uploadMutationNames.includes(field.name.value))
  }))
const typeDefs = buildASTSchema({
  kind: Kind.DOCUMENT,
  definitions: [
    ...parse('type Query { ok: Boolean }').definitions,
    ...uploadMutationTypes,
    ...[
      'CreateUserAssetUploadPayload',
      'UploadHeader',
      'UploadUserAssetPayload',
      'ScopeDirective',
      'OAuthScopeEnum'
    ].flatMap(parseTypeDefs)
  ]
})
const schema = addResolversToSchema({
  schema: typeDefs,
  resolvers: composeResolvers(
    {Mutation: {createUserAssetUpload, finishUserAssetUpload}},
    permissions,
    typeDefs
  ),
  resolverValidationOptions: {requireResolversToMatchSchema: 'ignore'}
})

const CREATE = `
  mutation Create($pageId: ID!, $name: String!, $contentType: String!, $size: Int!) {
    createUserAssetUpload(pageId: $pageId, name: $name, contentType: $contentType, size: $size) {
      url
      headers { name value }
      token
    }
  }
`
const FINISH = `
  mutation Finish($token: String!) {
    finishUserAssetUpload(token: $token) { url name type size }
  }
`

const MP4_BYTES = Buffer.concat([
  Buffer.from([0, 0, 0, 0x18]),
  Buffer.from('ftypmp42'),
  Buffer.alloc(52)
])
const PNG_BYTES = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(56)
])

const originalCwd = process.cwd()
const originalEnv = {...process.env}
let storeRoot: string
const userIds: string[] = []

const insertUser = async () => {
  const id = `directUpload|${generateUID()}`
  await pg
    .insertInto('User')
    .values({id, email: `${id}@example.com`, picture: '', preferredName: id})
    .execute()
  userIds.push(id)
  return id
}

const insertPage = async (ownerId: string, viewerId?: string) => {
  const {id: pageId} = await pg
    .insertInto('Page')
    .values({userId: ownerId, sortOrder: ''})
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('PageUserAccess')
    .values([
      {pageId, userId: ownerId, role: 'owner' as const},
      ...(viewerId ? [{pageId, userId: viewerId, role: 'viewer' as const}] : [])
    ])
    .execute()
  await updatePageAccessTable(pg, pageId)
  return CipherId.toClient(pageId, 'page')
}

const getBytesUploaded = async (userId: string) => {
  const row = await pg
    .selectFrom('UserDetail')
    .select('bytesUploaded')
    .where('id', '=', userId)
    .executeTakeFirst()
  return Number(row?.bytesUploaded ?? 0)
}

const run = async (
  document: string,
  variableValues: Record<string, unknown>,
  userId: string | null
) => {
  const dataLoader = getNewDataLoader('userAssetDirectUpload.test')
  try {
    return await execute({
      schema,
      document: parse(document),
      variableValues,
      contextValue: {
        authToken: userId ? new AuthToken({sub: userId, tms: []}) : null,
        dataLoader,
        rateLimiter: new InMemoryRateLimiter({scheduleGc: false}),
        ip: '127.0.0.1',
        _shield: {cache: {}}
      }
    })
  } finally {
    dataLoader.dispose()
  }
}

type CreatedUpload = {
  url: string
  headers: {name: string; value: string}[]
  token: string
}

const getManager = async () => (await getFileStoreManager()) as LocalFileStoreManager

const createUpload = (userId: string, pageId: string, size: number, contentType = 'video/mp4') =>
  run(CREATE, {pageId, name: 'clip.mp4', contentType, size}, userId)

const createAndSend = async (userId: string, pageId: string, bytes: Buffer, size?: number) => {
  const res = await createUpload(userId, pageId, size ?? bytes.byteLength)
  expect(res.errors).toBeUndefined()
  const upload = res.data!.createUserAssetUpload as CreatedUpload
  const {key} = verifyUserAssetUploadToken(upload.token)!
  const manager = await getManager()
  await manager.writeDirectUpload(key, bytes.byteLength, Readable.from([bytes]))
  return {upload, key, manager}
}

const finish = (token: string, userId: string) => run(FINISH, {token}, userId)

const sendAgain = (manager: LocalFileStoreManager, key: PartialPath) =>
  manager.writeDirectUpload(key, MP4_BYTES.byteLength, Readable.from([MP4_BYTES]))

beforeAll(async () => {
  storeRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'direct-upload-'))
  process.chdir(storeRoot)
  process.env.FILE_STORE_PROVIDER = 'local'
  process.env.CDN_BASE_URL = ''
})

afterAll(async () => {
  process.chdir(originalCwd)
  process.env = originalEnv
  await fs.promises.rm(storeRoot, {recursive: true, force: true})
  await pg.deleteFrom('Page').where('userId', 'in', userIds).execute()
  await pg.deleteFrom('UserDetail').where('id', 'in', userIds).execute()
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
  await getRedis().del(...userIds.map((id) => `userAssetUploadHolds:${id}`))
  getRedis().disconnect()
})

test('a sent video is moved into the store and counted once when it finishes', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const {upload, key, manager} = await createAndSend(userId, pageId, MP4_BYTES)
  expect(upload.url).toMatch(/\/self-hosted-upload$/)
  expect(upload.headers).toEqual([{name: 'x-upload-token', value: upload.token}])
  expect(key).toMatch(new RegExp(`^Page/${CipherId.fromClient(pageId)[1]}/assets/[\\w-]+\\.mp4$`))
  expect(await manager.checkExists(key)).toBe(false)
  expect(await getBytesUploaded(userId)).toBe(0)
  const finishedUpload = {
    finishUserAssetUpload: {
      url: expect.stringContaining(`/assets/${key}`),
      name: 'clip.mp4',
      type: 'video/mp4',
      size: MP4_BYTES.byteLength
    }
  }
  const finished = await finish(upload.token, userId)
  expect(finished.errors).toBeUndefined()
  expect(finished.data).toEqual(finishedUpload)
  expect(await manager.checkExists(key)).toBe(true)
  expect((await manager.readUpload(key, 1))?.size).toBe(0)
  await expect(sendAgain(manager, key)).rejects.toThrow(DirectUploadExistsError)
  const finishedAgain = await finish(upload.token, userId)
  expect(finishedAgain.data).toEqual(finishedUpload)
  expect(await getBytesUploaded(userId)).toBe(MP4_BYTES.byteLength)
})

test('a file whose bytes are not the type it claimed is deleted and not counted', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const {upload, key, manager} = await createAndSend(userId, pageId, PNG_BYTES)
  const [first, second] = await Promise.all([
    finish(upload.token, userId),
    finish(upload.token, userId)
  ])
  expect(first.errors?.[0]?.message).toMatch(/Expected video\/mp4/)
  expect(second.errors?.[0]?.message).toBe('The upload is no longer open. Please try again')
  expect((await manager.readUpload(key, 1))?.size).toBe(0)
  await expect(sendAgain(manager, key)).rejects.toThrow(DirectUploadExistsError)
  expect(await manager.checkExists(key)).toBe(false)
  expect(await getBytesUploaded(userId)).toBe(0)
})

test('a stored file of another size than the one signed is deleted and not counted', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const {upload, key, manager} = await createAndSend(userId, pageId, MP4_BYTES, 1000)
  const finished = await finish(upload.token, userId)
  expect(finished.errors?.[0]?.message).toBe(
    `Expected 1000 bytes but received ${MP4_BYTES.byteLength}`
  )
  expect((await manager.readUpload(key, 1))?.size).toBe(0)
  expect(await getBytesUploaded(userId)).toBe(0)
})

test('finishing before the file arrives closes it, counts nothing and lets go of its hold', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  await pg.insertInto('UserDetail').values({id: userId, bytesUploaded: 499_999_000}).execute()
  const res = await createUpload(userId, pageId, 1000)
  const {token} = res.data!.createUserAssetUpload as CreatedUpload
  const finished = await finish(token, userId)
  expect(finished.errors?.[0]?.extensions?.code).toBe('NOT_FOUND')
  expect(await getBytesUploaded(userId)).toBe(499_999_000)
  const {key} = verifyUserAssetUploadToken(token)!
  const manager = await getManager()
  await expect(
    manager.writeDirectUpload(key, 1000, Readable.from([Buffer.alloc(1000)]))
  ).rejects.toThrow(DirectUploadExistsError)
  const finishedAgain = await finish(token, userId)
  expect(finishedAgain.errors?.[0]?.extensions?.code).toBe('CONFLICT')
  expect((await createUpload(userId, pageId, 1000)).errors).toBeUndefined()
})

test('finishing while the file is still being sent keeps its hold', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  await pg.insertInto('UserDetail').values({id: userId, bytesUploaded: 499_999_000}).execute()
  const res = await createUpload(userId, pageId, 1000)
  const {token} = res.data!.createUserAssetUpload as CreatedUpload
  const {key} = verifyUserAssetUploadToken(token)!
  const partPath = path.join(storeRoot, `self-hosted/.upload/${key}.part`)
  await fs.promises.mkdir(path.dirname(partPath), {recursive: true})
  await fs.promises.writeFile(partPath, 'ab')
  const finished = await finish(token, userId)
  expect(finished.errors?.[0]?.message).toBe('The file is still uploading. Please try again')
  expect(finished.errors?.[0]?.extensions?.code).toBe('CONFLICT')
  const stillHeld = await createUpload(userId, pageId, 1)
  expect(stillHeld.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS')
  await fs.promises.rm(partPath)
})

test('a forged, expired or borrowed token is refused', async () => {
  const userId = await insertUser()
  const otherUserId = await insertUser()
  const pageId = await insertPage(userId)
  const {upload} = await createAndSend(userId, pageId, MP4_BYTES)
  const claims = {sub: userId, key: 'Page/1/assets/a.mp4', size: 1, type: 'video/mp4', name: 'a'}
  const secret = Buffer.from(process.env.SERVER_SECRET!, 'base64')
  const forged = sign(claims, 'not the secret', {audience: 'userAssetUpload'})
  const expired = sign(claims, secret, {audience: 'userAssetUpload', expiresIn: -10})
  const authToken = sign({sub: userId}, secret, {audience: 'action'})
  for (const token of [forged, expired, authToken]) {
    const res = await finish(token, userId)
    expect(res.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')
  }
  const borrowed = await finish(upload.token, otherUserId)
  expect(borrowed.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
})

test('a free user can send up to 64 MB, an image goes through uploadUserAsset, and a full quota is refused', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const tooBig = await createUpload(userId, pageId, 64_000_001)
  expect(tooBig.errors?.[0]?.message).toBe('Max file size is 64000000 bytes')
  for (const imageType of ['image/png', 'IMAGE/PNG', 'image/png; x=y']) {
    const image = await createUpload(userId, pageId, 100, imageType)
    expect(image.errors?.[0]?.message).toBe('Upload images with uploadUserAsset')
  }
  await pg.insertInto('UserDetail').values({id: userId, bytesUploaded: 499_999_000}).execute()
  const overQuota = await createUpload(userId, pageId, 2000)
  expect(overQuota.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS')
  expect(await getBytesUploaded(userId)).toBe(499_999_000)
})

test('an upload holds its bytes until it finishes or is refused', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  await pg.insertInto('UserDetail').values({id: userId, bytesUploaded: 499_999_850}).execute()
  const video = await createAndSend(userId, pageId, MP4_BYTES)
  const image = await createAndSend(userId, pageId, PNG_BYTES)
  const blocked = await createUpload(userId, pageId, 23)
  expect(blocked.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS')
  expect((await finish(image.upload.token, userId)).errors?.[0]?.extensions?.code).toBe(
    'BAD_USER_INPUT'
  )
  expect((await finish(video.upload.token, userId)).errors).toBeUndefined()
  expect((await createUpload(userId, pageId, 86)).errors).toBeUndefined()
  expect(await getBytesUploaded(userId)).toBe(499_999_850 + MP4_BYTES.byteLength)
})

test('an expired hold is dropped only once its upload is cancelled and closed', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  await pg.insertInto('UserDetail').values({id: userId, bytesUploaded: 499_999_000}).execute()
  const manager = await getManager()
  const cancelUpload = jest.spyOn(manager, 'cancelUpload').mockResolvedValue(false)
  const expiredKey = 'Page/1/assets/abandoned.mp4' as PartialPath
  await sendAgain(manager, expiredKey)
  await getRedis().zadd(`userAssetUploadHolds:${userId}`, Date.now() - 1, `1000:${expiredKey}`)
  const kept = await createUpload(userId, pageId, 1)
  expect(cancelUpload).toHaveBeenCalledWith(expiredKey)
  expect(kept.errors?.[0]?.extensions?.code).toBe('TOO_MANY_REQUESTS')
  cancelUpload.mockRejectedValue(new Error('The store timed out'))
  expect((await createUpload(userId, pageId, 1)).errors?.[0]?.extensions?.code).toBe(
    'TOO_MANY_REQUESTS'
  )
  expect((await manager.readUpload(expiredKey, 1))?.size).toBe(MP4_BYTES.byteLength)
  cancelUpload.mockResolvedValue(true)
  const closeUpload = jest
    .spyOn(manager, 'closeUpload')
    .mockRejectedValueOnce(new Error('The store timed out'))
  expect((await createUpload(userId, pageId, 1)).errors?.[0]?.extensions?.code).toBe(
    'TOO_MANY_REQUESTS'
  )
  expect((await createUpload(userId, pageId, 1)).errors).toBeUndefined()
  expect((await manager.readUpload(expiredKey, 1))?.size).toBe(0)
  closeUpload.mockRestore()
  cancelUpload.mockRestore()
})

test('a hold that cannot be read is refused as unavailable', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const readHolds = jest
    .spyOn(getRedis(), 'zrangebyscore')
    .mockRejectedValueOnce(new Error('The store timed out'))
  const res = await createUpload(userId, pageId, 100)
  expect(res.errors?.[0]?.extensions?.code).toBe('SERVICE_UNAVAILABLE')
  readHolds.mockRestore()
})

test('a file finished past the quota is deleted and not counted', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const uploads = await Promise.all([
    createAndSend(userId, pageId, MP4_BYTES),
    createAndSend(userId, pageId, MP4_BYTES)
  ])
  await pg.insertInto('UserDetail').values({id: userId, bytesUploaded: 499_999_900}).execute()
  const results = await Promise.all(uploads.map(({upload}) => finish(upload.token, userId)))
  const codes = results.map((res) => res.errors?.[0]?.extensions?.code)
  expect(codes.filter((code) => code === 'TOO_MANY_REQUESTS')).toHaveLength(1)
  const {manager} = uploads[0]!
  const stored = await Promise.all(uploads.map(({key}) => manager.checkExists(key)))
  const staged = await Promise.all(uploads.map(({key}) => manager.readUpload(key, 1)))
  expect(stored.filter(Boolean)).toHaveLength(1)
  expect(staged.map((upload) => upload?.size)).toEqual([0, 0])
  expect(await getBytesUploaded(userId)).toBe(499_999_900 + MP4_BYTES.byteLength)
})

test('two finishes of one upload both succeed and count it once', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const {upload, key, manager} = await createAndSend(userId, pageId, MP4_BYTES)
  const results = await Promise.all([finish(upload.token, userId), finish(upload.token, userId)])
  expect(results.map((res) => res.errors)).toEqual([undefined, undefined])
  expect(await manager.checkExists(key)).toBe(true)
  expect(await getBytesUploaded(userId)).toBe(MP4_BYTES.byteLength)
})

test('a move that stored the file but failed to say so is counted, and one that stored nothing is not', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  const stored = await createAndSend(userId, pageId, MP4_BYTES)
  const lost = await createAndSend(userId, pageId, MP4_BYTES)
  const {manager} = stored
  const moveFile = manager.moveFile.bind(manager)
  const move = jest
    .spyOn(manager, 'moveFile')
    .mockImplementationOnce(async (...args) => {
      await moveFile(...args)
      throw new Error('The store timed out')
    })
    .mockImplementationOnce(async () => {
      throw new Error('The store timed out')
    })
  expect((await finish(stored.upload.token, userId)).errors).toBeUndefined()
  const failed = await finish(lost.upload.token, userId)
  move.mockRestore()
  expect(failed.errors?.[0]?.extensions?.code).toBe('SERVICE_UNAVAILABLE')
  expect(await manager.checkExists(stored.key)).toBe(true)
  expect(await manager.checkExists(lost.key)).toBe(false)
  expect(await getBytesUploaded(userId)).toBe(MP4_BYTES.byteLength)
  expect((await finish(lost.upload.token, userId)).errors).toBeUndefined()
  expect(await getBytesUploaded(userId)).toBe(MP4_BYTES.byteLength * 2)
})

test('an empty id or an id that is not a page is refused', async () => {
  const userId = await insertUser()
  const pageId = await insertPage(userId)
  for (const badId of ['', pageId.replace('page:', 'task:')]) {
    const res = await createUpload(userId, badId, 10)
    expect(res.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')
  }
})

test('a page viewer and a signed-out caller are refused', async () => {
  const ownerId = await insertUser()
  const viewerId = await insertUser()
  const pageId = await insertPage(ownerId, viewerId)
  const viewer = await createUpload(viewerId, pageId, 10)
  expect(viewer.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
  const signedOut = await run(
    CREATE,
    {pageId, name: 'a.mp4', contentType: 'video/mp4', size: 10},
    null
  )
  expect(signedOut.errors?.[0]?.message).toBe('Not signed in')
})
