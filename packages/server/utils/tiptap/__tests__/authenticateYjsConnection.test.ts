import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../../../generateUID'
import getKysely from '../../../postgres/getKysely'
import {updatePageAccessTable} from '../../../postgres/updatePageAccessTable'
import {blacklistJWT, blacklistJWTSession, refreshJWTSession} from '../../blacklistJWT'
import {CipherId} from '../../CipherId'
import {toEpochSeconds} from '../../epochTime'
import {feistelCipher} from '../../feistelCipher'
import getPubSub from '../../getPubSub'
import getRedis from '../../getRedis'
import {authenticateYjsConnection} from '../authenticateYjsConnection'

const pg = getKysely()
const ownerId = `authOwner|${generateUID()}`
const viewerId = `authViewer|${generateUID()}`
const orgId = generateUID()
const teamId = generateUID()
const meetingId = generateUID()

const authenticate = async (
  documentName: string,
  userId: string,
  session: {jti?: string; connectedAt?: number} = {}
) => {
  const iat = toEpochSeconds(new Date()) - 60
  const connectionConfig = {readOnly: false, isAuthenticated: false}
  await authenticateYjsConnection({
    documentName,
    context: {userId, iat, exp: iat + 3600, ...session},
    connectionConfig
  })
  return connectionConfig
}

let pageId: number

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [ownerId, viewerId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
  const page = await pg
    .insertInto('Page')
    .values({userId: ownerId, sortOrder: ''})
    .returning('id')
    .executeTakeFirstOrThrow()
  pageId = page.id
  await pg
    .insertInto('PageUserAccess')
    .values([
      {pageId, userId: ownerId, role: 'owner'},
      {pageId, userId: viewerId, role: 'viewer'}
    ])
    .execute()
  await updatePageAccessTable(pg, pageId)
  await pg.insertInto('Organization').values({id: orgId, name: 'Yjs Auth Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Yjs Auth Team', orgId}).execute()
  await pg
    .insertInto('TeamMember')
    .values({id: TeamMemberId.join(teamId, ownerId), teamId, userId: ownerId})
    .execute()
  await pg
    .insertInto('NewMeeting')
    .values({
      id: meetingId,
      teamId,
      facilitatorStageId: 'stage1',
      meetingType: 'retrospective',
      name: 'Yjs Auth Meeting',
      meetingCount: 1,
      meetingNumber: 1,
      phases: JSON.stringify([])
    })
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('NewMeeting').where('id', '=', meetingId).execute()
  await pg.deleteFrom('TeamMember').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('Page').where('userId', '=', ownerId).execute()
  await pg.deleteFrom('User').where('id', 'in', [ownerId, viewerId]).execute()
  const pubSub = getPubSub()
  pubSub.destroy()
  await Promise.all([pubSub.publisher.quit(), pubSub.subscriber.quit(), getRedis().quit()])
  await pg.destroy()
})

test('opens the canonical page document with the role the user has', async () => {
  const documentName = CipherId.toClient(pageId, 'page')
  expect(await authenticate(documentName, ownerId)).toMatchObject({readOnly: false})
  expect(await authenticate(documentName, viewerId)).toMatchObject({readOnly: true})
})

test('rejects other names that resolve to the same page', async () => {
  const pageCode = CipherId.encrypt(pageId)
  for (const alias of [`doc:${pageCode}`, `page:0${pageCode}`, `page:${pageCode}:x`]) {
    await expect(authenticate(alias, ownerId)).rejects.toMatchObject({reason: 'InvalidDocument'})
  }
})

test('rejects names that cannot be a page', async () => {
  let codeBeyondDbIds = 1
  while (feistelCipher.decrypt(codeBeyondDbIds) <= 2 ** 31 - 1) codeBeyondDbIds++
  for (const documentName of [`page:${codeBeyondDbIds}`, `page:${2 ** 32 + 7}`, 'page:-12']) {
    await expect(authenticate(documentName, ownerId)).rejects.toMatchObject({
      reason: 'InvalidDocument'
    })
  }
})

test('rejects a session that signed out', async () => {
  const jti = generateUID()
  await blacklistJWTSession(jti)
  await expect(
    authenticate(CipherId.toClient(pageId, 'page'), ownerId, {jti, connectedAt: Date.now() - 1000})
  ).rejects.toMatchObject({reason: 'Unauthenticated'})
})

test('keeps a refreshed session working only on sockets opened before the refresh', async () => {
  const jti = generateUID()
  const refreshedAt = Date.now()
  await refreshJWTSession(jti, generateUID(), {refreshedAt})
  const documentName = CipherId.toClient(pageId, 'page')
  expect(
    await authenticate(documentName, ownerId, {jti, connectedAt: refreshedAt - 1000})
  ).toMatchObject({readOnly: false})
  await expect(
    authenticate(documentName, ownerId, {jti, connectedAt: refreshedAt + 1000})
  ).rejects.toMatchObject({reason: 'Unauthenticated'})
})

test('gives team members read-only meeting awareness and denies everyone else as Unauthorized', async () => {
  const documentName = `meeting:${meetingId}`
  expect(await authenticate(documentName, ownerId)).toMatchObject({readOnly: true})
  await expect(authenticate(documentName, viewerId)).rejects.toMatchObject({
    reason: 'Unauthorized'
  })
  // Unauthenticated would sign the tab out, but a socket opened on a public page before signing in has no session either
  await expect(
    authenticateYjsConnection({
      documentName,
      context: {connectedAt: Date.now()},
      connectionConfig: {readOnly: false, isAuthenticated: false}
    })
  ).rejects.toMatchObject({reason: 'Unauthorized'})
})

const askAsTab = (documentName: string, tab: {sessionId: string; retriesDeniedDocs: boolean}) =>
  authenticateYjsConnection({
    documentName,
    context: {connectedAt: Date.now(), ...tab},
    connectionConfig: {readOnly: false, isAuthenticated: false}
  })

test('sends home a tab on old code that keeps asking for a page it cannot open', async () => {
  const documentName = CipherId.toClient(pageId, 'page')
  const tab = {sessionId: generateUID(), retriesDeniedDocs: true}
  await expect(askAsTab(documentName, tab)).rejects.toMatchObject({reason: 'Unauthorized'})
  await expect(askAsTab(documentName, tab)).rejects.toMatchObject({reason: 'Unauthorized'})
  await expect(askAsTab(documentName, tab)).rejects.toMatchObject({reason: 'InvalidDocument'})
})

test('keeps refusing a tab that stops asking for a denied page as Unauthorized', async () => {
  const documentName = CipherId.toClient(pageId, 'page')
  const tab = {sessionId: generateUID(), retriesDeniedDocs: false}
  for (let attempt = 0; attempt < 4; attempt++) {
    await expect(askAsTab(documentName, tab)).rejects.toMatchObject({reason: 'Unauthorized'})
  }
})

test('counts the denials of each tab apart', async () => {
  const documentName = CipherId.toClient(pageId, 'page')
  const loopingTab = {sessionId: generateUID(), retriesDeniedDocs: true}
  for (let attempt = 0; attempt < 3; attempt++) {
    await askAsTab(documentName, loopingTab).catch(() => {})
  }
  const otherTab = {sessionId: generateUID(), retriesDeniedDocs: true}
  await expect(askAsTab(documentName, otherTab)).rejects.toMatchObject({reason: 'Unauthorized'})
})

test('never sends a tab home over a meeting it cannot open', async () => {
  const documentName = `meeting:${meetingId}`
  const tab = {sessionId: generateUID(), retriesDeniedDocs: true}
  for (let attempt = 0; attempt < 3; attempt++) {
    await expect(askAsTab(documentName, tab)).rejects.toMatchObject({reason: 'Unauthorized'})
  }
})

test('rejects a session that was invalidated after the socket opened', async () => {
  await blacklistJWT(viewerId, toEpochSeconds(new Date()) + 1)
  await expect(authenticate(CipherId.toClient(pageId, 'page'), viewerId)).rejects.toMatchObject({
    reason: 'Unauthenticated'
  })
})
