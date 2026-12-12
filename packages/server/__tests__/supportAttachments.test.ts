import {readFileSync} from 'node:fs'
import path from 'node:path'
import {addResolversToSchema} from '@graphql-tools/schema'
import type {JSONContent} from '@tiptap/core'
import {buildSchema, execute, parse} from 'graphql'
import AuthToken from '../database/types/AuthToken'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import composeResolvers from '../graphql/composeResolvers'
import uploadUserAsset, {validateScope} from '../graphql/public/mutations/uploadUserAsset'
import permissions from '../graphql/public/permissions'
import type {AssetScopeEnum} from '../graphql/public/resolverTypes'
import OAuthScopeEnum from '../graphql/public/types/OAuthScopeEnum'
import getKysely from '../postgres/getKysely'
import {docOf, fileNode, imageNode, textParagraph} from '../support/__tests__/attachmentDoc'
import getSupportAttachmentNodes from '../support/getSupportAttachmentNodes'
import SupportThreadId from '../support/SupportThreadId'
import {InMemoryRateLimiter} from '../utils/rateLimiters/InMemoryRateLimiter'
import {createPatBearerToken, HOST, PROTOCOL, sendPublic, signUp} from './common'
import {PNG_BASE64} from './mcpClient'
import {getOAuthAccessToken} from './oauthClient'
import {
  allGrants,
  CREATE,
  countOrgThreads,
  impersonationCookie,
  SUPPORT_THREADS,
  seedForNewCustomer,
  superUserCookie
} from './supportTestHelpers'

const pg = getKysely()

afterAll(async () => {
  await pg.destroy()
})

const typeDefs = buildSchema(
  readFileSync(path.join(__dirname, '../graphql/public/schema.graphql'), 'utf8')
)
const uploadSchema = addResolversToSchema({
  schema: typeDefs,
  resolvers: composeResolvers({Mutation: {uploadUserAsset}}, permissions, typeDefs)
})

const UPLOAD_USER_ASSET = `
  mutation UploadUserAssetMutation($file: File!, $scope: AssetScopeEnum!, $scopeKey: ID!) {
    uploadUserAsset(file: $file, scope: $scope, scopeKey: $scopeKey) {
      url
    }
  }
`

const EMBED_USER_ASSET = `
  mutation EmbedUserAssetMutation($url: URL!, $scope: AssetScopeEnum!, $scopeKey: ID!) {
    embedUserAsset(url: $url, scope: $scope, scopeKey: $scopeKey) {
      url
    }
  }
`

const REFUSED_MESSAGE = "Access tokens can't use support attachments"
const EVERY_SCOPE = Object.values(OAuthScopeEnum).join(' ')

const getPat = (cookie: string) =>
  createPatBearerToken(cookie, Object.keys(OAuthScopeEnum), allGrants)

const uploadToSupport = (bearerToken: string, scope: string, scopeKey: string) =>
  sendPublic({
    query: UPLOAD_USER_ASSET,
    variables: {file: null, scope, scopeKey},
    uploadables: {file: new File(['hello'], 'notes.txt', {type: 'text/plain'})},
    bearerToken
  })

const embedIntoSupport = (bearerToken: string, scope: string, scopeKey: string) =>
  sendPublic({
    query: EMBED_USER_ASSET,
    variables: {url: 'https://example.com/a.png', scope, scopeKey},
    bearerToken
  })

const expectRefused = (res: {errors?: {message: string; extensions?: {code: string}}[]}) => {
  expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
  expect(res.errors?.[0]?.message).toBe(REFUSED_MESSAGE)
}

test('a PAT holding every scope cannot upload to a support thread', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await uploadToSupport(
    await getPat(customer.cookie),
    'Support',
    SupportThreadId.join(threadId)
  )
  expectRefused(res)
})

test('an OAuth access token holding every scope cannot upload to a support thread', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await uploadToSupport(
    await getOAuthAccessToken(customer.cookie, EVERY_SCOPE),
    'Support',
    SupportThreadId.join(threadId)
  )
  expectRefused(res)
})

test('a PAT and an OAuth access token cannot embed into a support thread', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const scopeKey = SupportThreadId.join(threadId)
  const tokens = [
    await getPat(customer.cookie),
    await getOAuthAccessToken(customer.cookie, EVERY_SCOPE)
  ]
  for (const token of tokens) {
    for (const scope of ['Support', 'SupportNote']) {
      expectRefused(await embedIntoSupport(token, scope, scopeKey))
    }
  }
})

const UPLOAD_WITH_DETAILS = `
  mutation UploadUserAssetWithDetailsMutation($file: File!, $scope: AssetScopeEnum!, $scopeKey: ID!) {
    uploadUserAsset(file: $file, scope: $scope, scopeKey: $scopeKey) {
      url
      name
      type
    }
  }
`

const textFile = () => new File(['hello'], 'notes.txt', {type: 'text/plain'})
const harFile = () => new File(['{}'], 'session.har', {type: ''})

const upload = (cookie: string, scope: string, scopeKey: string, file = textFile()) =>
  sendPublic({
    query: UPLOAD_WITH_DETAILS,
    variables: {file: null, scope, scopeKey},
    uploadables: {file},
    cookie
  })

const embed = (cookie: string, scope: string, scopeKey: string) =>
  sendPublic({
    query: EMBED_USER_ASSET,
    variables: {url: 'https://example.com/a.png', scope, scopeKey},
    cookie
  })

const getUploadPath = (res: {data?: {uploadUserAsset?: {url: string} | null} | null}) =>
  new URL(res.data!.uploadUserAsset!.url).pathname

const getThreadCode = (threadId: number) => SupportThreadId.join(threadId).split(':')[1]

const threadNotFound = {message: 'Support thread not found', extensions: {code: 'NOT_FOUND'}}

test('a member uploads to Support and the url is Support/{code}/assets/…', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await upload(customer.cookie, 'Support', SupportThreadId.join(threadId))
  expect(res.errors).toBeUndefined()
  expect(getUploadPath(res)).toMatch(
    new RegExp(`^/assets/Support/${getThreadCode(threadId)}/assets/[\\w-]+\\.txt$`)
  )
})

test('su who is not a member uploads to Support', async () => {
  const {threadId} = await seedForNewCustomer()
  const res = await upload(
    superUserCookie(await signUp()),
    'Support',
    SupportThreadId.join(threadId)
  )
  expect(res.errors).toBeUndefined()
  expect(getUploadPath(res)).toMatch(
    new RegExp(`^/assets/Support/${getThreadCode(threadId)}/assets/[\\w-]+\\.txt$`)
  )
})

test('a non-member is refused', async () => {
  const {threadId} = await seedForNewCustomer()
  const outsider = await signUp()
  const res = await upload(outsider.cookie, 'Support', SupportThreadId.join(threadId))
  expect(res.errors?.[0]).toMatchObject(threadNotFound)
})

test('a customer member cannot upload to SupportNote', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await upload(customer.cookie, 'SupportNote', SupportThreadId.join(threadId))
  expect(res.errors?.[0]).toMatchObject({
    message: 'Only Parabol staff can attach files to internal notes',
    extensions: {code: 'FORBIDDEN'}
  })
})

test('su uploads to SupportNote', async () => {
  const {threadId} = await seedForNewCustomer()
  const res = await upload(
    superUserCookie(await signUp()),
    'SupportNote',
    SupportThreadId.join(threadId)
  )
  expect(res.errors).toBeUndefined()
  expect(
    getUploadPath(res).startsWith(`/assets/SupportNote/${getThreadCode(threadId)}/assets/`)
  ).toBe(true)
})

test('an impersonation session is refused', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const res = await upload(
    impersonationCookie(customer, staff.userId),
    'Support',
    SupportThreadId.join(threadId)
  )
  expect(res.errors?.[0]).toMatchObject({
    message: 'An impersonation session cannot do this',
    extensions: {code: 'FORBIDDEN'}
  })
})

test('a file with an empty type uploads to Support', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await upload(customer.cookie, 'Support', SupportThreadId.join(threadId), harFile())
  expect(res.errors).toBeUndefined()
  expect(res.data.uploadUserAsset).toMatchObject({
    type: 'application/octet-stream',
    name: 'session.har'
  })
  expect(getUploadPath(res)).toMatch(
    new RegExp(`^/assets/Support/${getThreadCode(threadId)}/assets/[\\w-]+\\.bin$`)
  )
})

test('a file with an empty type uploads to the sender’s own folder', async () => {
  const customer = await signUp()
  const res = await upload(customer.cookie, 'User', customer.userId, harFile())
  expect(res.errors).toBeUndefined()
  expect(res.data.uploadUserAsset).toMatchObject({
    type: 'application/octet-stream',
    name: 'session.har'
  })
  expect(getUploadPath(res)).toMatch(
    new RegExp(`^/assets/User/${customer.userId}/assets/[\\w-]+\\.bin$`)
  )
})

test('a file with an empty type is still refused for Team', async () => {
  const customer = await signUp()
  const res = await upload(customer.cookie, 'Team', customer.teamId, harFile())
  expect(res.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')
})

test('su uploading to a thread that does not exist is refused', async () => {
  const {threadId} = await seedForNewCustomer()
  const res = await upload(
    superUserCookie(await signUp()),
    'Support',
    SupportThreadId.join(threadId + 1_000_000)
  )
  expect(res.errors?.[0]).toMatchObject(threadNotFound)
})

test('embedding into a support thread runs the same checks as uploading', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const scopeKey = SupportThreadId.join(threadId)
  const outsider = await signUp()
  expect((await embed(outsider.cookie, 'Support', scopeKey)).errors?.[0]).toMatchObject(
    threadNotFound
  )
  expect((await embed(customer.cookie, 'SupportNote', scopeKey)).errors?.[0]).toMatchObject({
    message: 'Only Parabol staff can attach files to internal notes',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(
    (
      await embed(
        superUserCookie(await signUp()),
        'Support',
        SupportThreadId.join(threadId + 1_000_000)
      )
    ).errors?.[0]
  ).toMatchObject(threadNotFound)
})

const fetchAsset = (assetPath: string, headers: Record<string, string>) =>
  fetch(`${PROTOCOL}://${HOST}${assetPath}`, {headers, redirect: 'manual'})

const getAssetPath = (scope: string, threadId: number, assetType = 'assets') =>
  `/assets/${scope}/${getThreadCode(threadId)}/${assetType}/x.png`

const expectPlaceholder = (res: Response) => {
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toBe('image/png')
  expect(res.headers.get('cache-control')).toContain('no-store')
}

test('a member reads a Support asset (307)', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await fetchAsset(getAssetPath('Support', threadId), {cookie: customer.cookie})
  expect(res.status).toBe(307)
})

test('su reads a Support asset (307)', async () => {
  const {threadId} = await seedForNewCustomer()
  const res = await fetchAsset(getAssetPath('Support', threadId), {
    cookie: superUserCookie(await signUp())
  })
  expect(res.status).toBe(307)
})

test('a non-member session gets the placeholder, not a 307', async () => {
  const {threadId} = await seedForNewCustomer()
  const outsider = await signUp()
  expectPlaceholder(await fetchAsset(getAssetPath('Support', threadId), {cookie: outsider.cookie}))
})

test('a PAT gets 403 and an OAuth token gets 403 for a Support asset its owner uploaded', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const uploaded = await upload(customer.cookie, 'Support', SupportThreadId.join(threadId))
  expect(uploaded.errors).toBeUndefined()
  const assetPath = getUploadPath(uploaded)
  const tokens = [
    await getPat(customer.cookie),
    await getOAuthAccessToken(customer.cookie, EVERY_SCOPE)
  ]
  for (const token of tokens) {
    const res = await fetchAsset(assetPath, {authorization: `Bearer ${token}`})
    expect(res.status).toBe(403)
  }
})

test('a member who left the org gets the placeholder', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  await pg
    .updateTable('OrganizationUser')
    .set({removedAt: new Date()})
    .where('userId', '=', customer.userId)
    .where('orgId', '=', customer.orgId)
    .execute()
  expectPlaceholder(await fetchAsset(getAssetPath('Support', threadId), {cookie: customer.cookie}))
})

test('a customer member gets the placeholder for a SupportNote asset of their own thread; su gets 307', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const notePath = getAssetPath('SupportNote', threadId)
  expectPlaceholder(await fetchAsset(notePath, {cookie: customer.cookie}))
  const res = await fetchAsset(notePath, {cookie: superUserCookie(await signUp())})
  expect(res.status).toBe(307)
})

test('Support/{code}/picture/x.png is the placeholder for a member', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  expectPlaceholder(
    await fetchAsset(getAssetPath('Support', threadId, 'picture'), {cookie: customer.cookie})
  )
})

test('a member gets the placeholder for a folder code that is not the canonical one', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const code = getThreadCode(threadId)
  const res = await fetchAsset(`/assets/Support/0${code}/assets/x.png`, {cookie: customer.cookie})
  expectPlaceholder(res)
})

test('a member of one thread gets the placeholder for another thread’s Support asset', async () => {
  const [{customer}, {threadId: otherThreadId}] = await Promise.all([
    seedForNewCustomer(),
    seedForNewCustomer()
  ])
  expectPlaceholder(
    await fetchAsset(getAssetPath('Support', otherThreadId), {cookie: customer.cookie})
  )
})

test('an impersonation session of a member reads Support (307) but gets the placeholder for SupportNote', async () => {
  const {customer, staff, threadId} = await seedForNewCustomer()
  const cookie = impersonationCookie(customer, staff.userId)
  const res = await fetchAsset(getAssetPath('Support', threadId), {cookie})
  expect(res.status).toBe(307)
  expectPlaceholder(await fetchAsset(getAssetPath('SupportNote', threadId), {cookie}))
})

test('a staff member whose session is not su gets the placeholder for Support and SupportNote', async () => {
  const {staff, threadId} = await seedForNewCustomer()
  expectPlaceholder(await fetchAsset(getAssetPath('Support', threadId), {cookie: staff.cookie}))
  expectPlaceholder(await fetchAsset(getAssetPath('SupportNote', threadId), {cookie: staff.cookie}))
  const res = await fetchAsset(getAssetPath('SupportNote', threadId), {
    cookie: superUserCookie(staff)
  })
  expect(res.status).toBe(307)
})

const ADD_WITH_ATTACHMENT = `mutation AddSupportMessageWithAttachment($threadId: ID!, $content: String!, $isInternal: Boolean) { addSupportMessage(threadId: $threadId, content: $content, isInternal: $isInternal) { message { id plaintextContent isInternal } } }`

const pngFile = () =>
  new File([Buffer.from(PNG_BASE64, 'base64')], 'screenshot.png', {type: 'image/png'})

const assetSrc = (scope: string, threadId: number) =>
  `${PROTOCOL}://${HOST}/assets/${scope}/${getThreadCode(threadId)}/assets/a.avif`

const addWithImage = (cookie: string, threadId: number, src: string, isInternal?: boolean) =>
  sendPublic({
    query: ADD_WITH_ATTACHMENT,
    variables: {
      threadId: SupportThreadId.join(threadId),
      content: docOf(imageNode(src)),
      isInternal
    },
    cookie
  })

const foreignAttachment = {
  message: 'This message has an attachment from somewhere else. Attach the file again.',
  extensions: {code: 'BAD_USER_INPUT'}
}

test('a message pointing at another thread’s attachment is refused', async () => {
  const [{customer, threadId}, {threadId: otherThreadId}] = await Promise.all([
    seedForNewCustomer(),
    seedForNewCustomer()
  ])
  const res = await addWithImage(customer.cookie, threadId, assetSrc('Support', otherThreadId))
  expect(res.errors?.[0]).toMatchObject(foreignAttachment)
})

test('an image uploaded to the thread is sent and reads as a sent image in the customer’s list', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const uploaded = await upload(
    customer.cookie,
    'Support',
    SupportThreadId.join(threadId),
    pngFile()
  )
  expect(uploaded.errors).toBeUndefined()
  const res = await addWithImage(customer.cookie, threadId, uploaded.data.uploadUserAsset.url)
  expect(res.errors).toBeUndefined()
  expect(res.data.addSupportMessage.message.plaintextContent).toBe('Sent an image')
  const list = await sendPublic({query: SUPPORT_THREADS, cookie: customer.cookie})
  const thread = list.data.viewer.supportThreads.find(
    ({id}: {id: string}) => id === SupportThreadId.join(threadId)
  )
  expect(thread.messages.at(-1).plaintextContent).toBe('Sent an image')
})

test('a staff note may point at the thread’s reply attachment', async () => {
  const {staff, threadId} = await seedForNewCustomer()
  const res = await addWithImage(
    superUserCookie(staff),
    threadId,
    assetSrc('Support', threadId),
    true
  )
  expect(res.errors).toBeUndefined()
  expect(res.data.addSupportMessage.message).toMatchObject({
    plaintextContent: 'Sent an image',
    isInternal: true
  })
})

test('a reply cannot point at a note’s attachment', async () => {
  const {staff, threadId} = await seedForNewCustomer()
  const res = await addWithImage(
    superUserCookie(staff),
    threadId,
    assetSrc('SupportNote', threadId)
  )
  expect(res.errors?.[0]).toMatchObject(foreignAttachment)
})

test('a new thread with an image is refused', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const res = await sendPublic({
    query: CREATE,
    variables: {
      orgId: customer.orgId,
      content: docOf(textParagraph('See this'), imageNode(assetSrc('Support', threadId)))
    },
    cookie: customer.cookie
  })
  expect(res.errors?.[0]).toMatchObject(foreignAttachment)
})

describe('with support chat off', () => {
  const originalValue = process.env.SUPPORT_CHAT_ENABLED

  beforeEach(() => {
    process.env.SUPPORT_CHAT_ENABLED = 'false'
  })

  afterEach(() => {
    if (originalValue === undefined) delete process.env.SUPPORT_CHAT_ENABLED
    else process.env.SUPPORT_CHAT_ENABLED = originalValue
  })

  test('an upload is refused when support chat is off', async () => {
    const {customer, threadId} = await seedForNewCustomer()
    const dataLoader = getNewDataLoader('supportAttachments.test')
    try {
      const result = await execute({
        schema: uploadSchema,
        document: parse(UPLOAD_USER_ASSET),
        variableValues: {
          file: textFile(),
          scope: 'Support',
          scopeKey: SupportThreadId.join(threadId)
        },
        contextValue: {
          authToken: new AuthToken({sub: customer.userId, tms: [customer.teamId]}),
          dataLoader,
          rateLimiter: new InMemoryRateLimiter({scheduleGc: false}),
          ip: '127.0.0.1',
          _shield: {cache: {}}
        }
      })
      expect(result.errors?.[0]?.extensions?.code).toBe('NOT_IMPLEMENTED')
      expect(result.data?.uploadUserAsset ?? null).toBeNull()
    } finally {
      dataLoader.dispose()
    }
    const userDetail = await pg
      .selectFrom('UserDetail')
      .select('bytesUploaded')
      .where('id', '=', customer.userId)
      .executeTakeFirst()
    expect(Number(userDetail?.bytesUploaded ?? 0)).toBe(0)
  })
})

describe('validateScope', () => {
  const dataLoader = getNewDataLoader('supportAttachments.validateScope')

  afterAll(() => {
    dataLoader.dispose()
  })

  test.each(['../escape', 'a/b', 'a\\b'])(
    'refuses a scope code that could leave its folder: %s',
    async (teamId) => {
      const authToken = new AuthToken({sub: 'validateScopeViewer', tms: [teamId]})
      await expect(validateScope(authToken, 'Team', teamId, dataLoader)).rejects.toMatchObject({
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
  )

  test('refuses a scope it does not know', async () => {
    const authToken = new AuthToken({sub: 'validateScopeViewer', tms: []})
    await expect(
      validateScope(authToken, 'Unknown' as AssetScopeEnum, 'validateScopeViewer', dataLoader)
    ).rejects.toMatchObject({extensions: {code: 'FORBIDDEN'}})
  })
})

test('a customer cannot have a note image of their own thread copied into its Support folder', async () => {
  const {customer, threadId} = await seedForNewCustomer()
  const scopeKey = SupportThreadId.join(threadId)
  const staffCookie = superUserCookie(await signUp())
  const noteUpload = await upload(staffCookie, 'SupportNote', scopeKey, pngFile())
  expect(noteUpload.errors).toBeUndefined()
  const noteUrl: string = noteUpload.data.uploadUserAsset.url
  const noteFilename = noteUrl.split('/').at(-1)!
  const res = await sendPublic({
    query: EMBED_USER_ASSET,
    variables: {url: noteUrl, scope: 'Support', scopeKey},
    cookie: customer.cookie
  })
  expect(res.data?.embedUserAsset ?? null).toBeNull()
  expect(res.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')
  const copyPath = `/assets/Support/${getThreadCode(threadId)}/assets/${noteFilename}`
  const copyRes = await fetch(`${PROTOCOL}://${HOST}${copyPath}`, {
    headers: {cookie: staffCookie}
  })
  expect(copyRes.status).not.toBe(200)
  const noteRes = await fetch(`${PROTOCOL}://${HOST}${new URL(noteUrl).pathname}`, {
    headers: {cookie: staffCookie}
  })
  expect(noteRes.status).toBe(200)
})

describe('a new thread’s first message', () => {
  const START_AS_STAFF = `mutation StartSupportThreadAsStaffWithAttachment($orgId: ID!, $content: String!) { createSupportThread(orgId: $orgId, content: $content, isStaffStarted: true) { thread { id subject } } }`

  const uploadDraft = async (cookie: string, userId: string, file: File) => {
    const res = await upload(cookie, 'User', userId, file)
    expect(res.errors).toBeUndefined()
    return res.data.uploadUserAsset.url as string
  }

  const getName = (src: string) => new URL(src).pathname.split('/').at(-1) as `${string}.${string}`

  const startThread = (cookie: string, orgId: string, content: string) =>
    sendPublic({query: CREATE, variables: {orgId, content}, cookie})

  const getFirstMessageSrcs = async (clientThreadId: string) => {
    const {content} = await pg
      .selectFrom('SupportMessage')
      .select('content')
      .where('threadId', '=', SupportThreadId.split(clientThreadId)!)
      .orderBy('createdAt')
      .limit(1)
      .executeTakeFirstOrThrow()
    return getSupportAttachmentNodes(content as JSONContent).map(({attrs}) => attrs?.src)
  }

  const readBytes = async (assetPath: string, cookie: string) => {
    const res = await fetch(`${PROTOCOL}://${HOST}${assetPath}`, {headers: {cookie}})
    expect(res.status).toBe(200)
    return Buffer.from(await res.arrayBuffer())
  }

  const expectInThreadFolder = async (
    clientThreadId: string,
    draftSrcs: string[],
    cookies: {sender: string; reader: string}
  ) => {
    const newCode = SupportThreadId.toFolderCode(SupportThreadId.split(clientThreadId)!)
    const storedSrcs = await getFirstMessageSrcs(clientThreadId)
    expect(storedSrcs).toEqual(
      draftSrcs.map(
        (src) => `${PROTOCOL}://${HOST}/assets/Support/${newCode}/assets/${getName(src)}`
      )
    )
    for (const src of draftSrcs) {
      const copyPath = `/assets/Support/${newCode}/assets/${getName(src)}`
      const res = await fetchAsset(copyPath, {cookie: cookies.reader})
      expect(res.status).toBe(307)
      const copyBytes = await readBytes(copyPath, cookies.reader)
      expect(copyBytes.byteLength).toBeGreaterThan(0)
      expect(copyBytes).toEqual(await readBytes(new URL(src).pathname, cookies.sender))
    }
  }

  test('a first message with an image and a file creates the thread with both in its folder', async () => {
    const customer = await signUp()
    const imageSrc = await uploadDraft(customer.cookie, customer.userId, pngFile())
    const fileSrc = await uploadDraft(customer.cookie, customer.userId, textFile())
    const res = await startThread(
      customer.cookie,
      customer.orgId,
      docOf(textParagraph('See these'), imageNode(imageSrc), fileNode(fileSrc, 'notes.txt'))
    )
    expect(res.errors).toBeUndefined()
    const clientThreadId = res.data.createSupportThread.thread.id
    await expectInThreadFolder(clientThreadId, [imageSrc, fileSrc], {
      sender: customer.cookie,
      reader: customer.cookie
    })
  })

  test('an image-only first message is titled as a sent image', async () => {
    const customer = await signUp()
    const imageSrc = await uploadDraft(customer.cookie, customer.userId, pngFile())
    const res = await startThread(customer.cookie, customer.orgId, docOf(imageNode(imageSrc)))
    expect(res.errors).toBeUndefined()
    expect(res.data.createSupportThread.thread.subject).toBe('Sent an image')
  })

  test('a staff-started thread with a file works the same', async () => {
    const [customer, staff] = await Promise.all([signUp(), signUp()])
    const fileSrc = await uploadDraft(superUserCookie(staff), staff.userId, textFile())
    const res = await sendPublic({
      query: START_AS_STAFF,
      variables: {
        orgId: customer.orgId,
        content: docOf(textParagraph('Your invoice'), fileNode(fileSrc, 'notes.txt'))
      },
      cookie: superUserCookie(staff)
    })
    expect(res.errors).toBeUndefined()
    await expectInThreadFolder(res.data.createSupportThread.thread.id, [fileSrc], {
      sender: superUserCookie(staff),
      reader: customer.cookie
    })
  })

  test('a first message with a file the browser gave no type starts the thread with it', async () => {
    const customer = await signUp()
    const harSrc = await uploadDraft(customer.cookie, customer.userId, harFile())
    const res = await startThread(
      customer.cookie,
      customer.orgId,
      docOf(textParagraph('My session'), fileNode(harSrc, 'session.har'))
    )
    expect(res.errors).toBeUndefined()
    const clientThreadId = res.data.createSupportThread.thread.id
    await expectInThreadFolder(clientThreadId, [harSrc], {
      sender: customer.cookie,
      reader: customer.cookie
    })
    const [copySrc] = await getFirstMessageSrcs(clientThreadId)
    const servedCopy = await fetch(String(copySrc), {headers: {cookie: customer.cookie}})
    expect(servedCopy.headers.get('content-type')).toBe('application/octet-stream')
    expect(servedCopy.headers.get('content-disposition')).toBe('attachment')
  })

  test('the same start sent twice at once makes one thread', async () => {
    const customer = await signUp()
    const imageSrc = await uploadDraft(customer.cookie, customer.userId, pngFile())
    const content = docOf(textParagraph('At once'), imageNode(imageSrc))
    const starts = await Promise.all([
      startThread(customer.cookie, customer.orgId, content),
      startThread(customer.cookie, customer.orgId, content)
    ])
    starts.forEach((start) => expect(start.errors).toBeUndefined())
    expect(starts[1].data.createSupportThread.thread.id).toBe(
      starts[0].data.createSupportThread.thread.id
    )
    expect(await countOrgThreads(customer.orgId)).toBe(1)
  })

  test('the same start sent twice makes one thread', async () => {
    const customer = await signUp()
    const imageSrc = await uploadDraft(customer.cookie, customer.userId, pngFile())
    const content = docOf(textParagraph('Twice'), imageNode(imageSrc))
    const first = await startThread(customer.cookie, customer.orgId, content)
    const second = await startThread(customer.cookie, customer.orgId, content)
    expect(first.errors).toBeUndefined()
    expect(second.errors).toBeUndefined()
    expect(second.data.createSupportThread.thread.id).toBe(first.data.createSupportThread.thread.id)
    expect(await countOrgThreads(customer.orgId)).toBe(1)
  })

  test('an image from another user’s folder is refused', async () => {
    const [customer, otherUser] = await Promise.all([signUp(), signUp()])
    const otherSrc = await uploadDraft(otherUser.cookie, otherUser.userId, pngFile())
    const res = await startThread(customer.cookie, customer.orgId, docOf(imageNode(otherSrc)))
    expect(res.errors?.[0]).toMatchObject(foreignAttachment)
    expect(await countOrgThreads(customer.orgId)).toBe(0)
  })

  test('an image that is not one of the app’s assets is refused', async () => {
    const customer = await signUp()
    const res = await startThread(
      customer.cookie,
      customer.orgId,
      docOf(imageNode('https://example.com/a.png'))
    )
    expect(res.errors?.[0]).toMatchObject(foreignAttachment)
    expect(await countOrgThreads(customer.orgId)).toBe(0)
  })

  test('an access token cannot start a thread with an attachment', async () => {
    const customer = await signUp()
    const imageSrc = await uploadDraft(customer.cookie, customer.userId, pngFile())
    const tokens = [
      await getPat(customer.cookie),
      await getOAuthAccessToken(customer.cookie, EVERY_SCOPE)
    ]
    for (const bearerToken of tokens) {
      const res = await sendPublic({
        query: CREATE,
        variables: {orgId: customer.orgId, content: docOf(imageNode(imageSrc))},
        bearerToken
      })
      expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN')
    }
    expect(await countOrgThreads(customer.orgId)).toBe(0)
  })

  test('a copy that fails leaves no thread', async () => {
    const customer = await signUp()
    const missingSrc = `${PROTOCOL}://${HOST}/assets/User/${customer.userId}/assets/missing.avif`
    const res = await startThread(
      customer.cookie,
      customer.orgId,
      docOf(textParagraph('Lost'), imageNode(missingSrc))
    )
    expect(res.errors?.[0]?.extensions?.code).toBe('SERVICE_UNAVAILABLE')
    expect(await countOrgThreads(customer.orgId)).toBe(0)
  })

  test('a copy that fails after others landed leaves no thread', async () => {
    const customer = await signUp()
    const fileSrcs = await Promise.all(
      ['one', 'two', 'three', 'four'].map((name) =>
        uploadDraft(
          customer.cookie,
          customer.userId,
          new File([name], `${name}.txt`, {type: 'text/plain'})
        )
      )
    )
    const missingSrc = `${PROTOCOL}://${HOST}/assets/User/${customer.userId}/assets/missing.avif`
    const res = await startThread(
      customer.cookie,
      customer.orgId,
      docOf(
        textParagraph('Part way'),
        ...fileSrcs.map((src, index) => fileNode(src, `${index}.txt`)),
        imageNode(missingSrc)
      )
    )
    expect(res.errors?.[0]?.extensions?.code).toBe('SERVICE_UNAVAILABLE')
    expect(await countOrgThreads(customer.orgId)).toBe(0)
  })
})
