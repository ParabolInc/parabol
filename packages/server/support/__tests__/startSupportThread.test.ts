import type {JSONContent} from '@tiptap/core'
import {GraphQLError} from 'graphql'
import {sql} from 'kysely'
import appOrigin from '../../appOrigin'
import AuthToken from '../../database/types/AuthToken'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import getKysely from '../../postgres/getKysely'
import copySupportDraftAttachments, {toSupportThreadContent} from '../copySupportDraftAttachments'
import parseSupportMessageContent from '../parseSupportMessageContent'
import startSupportThread from '../startSupportThread'
import {docOf, imageNode, textParagraph} from './attachmentDoc'
import {cleanUpSupportSeeds, insertSupportOrg, insertSupportUser} from './supportSeed'

jest.mock('../copySupportDraftAttachments', () => {
  const actual = jest.requireActual('../copySupportDraftAttachments')
  return {...actual, __esModule: true, default: jest.fn()}
})

const copyAttachments = jest.mocked(copySupportDraftAttachments)
const pg = getKysely()
const dataLoader = getNewDataLoader('startSupportThread.test')

let customerId: string
let orgId: string

beforeEach(async () => {
  customerId = await insertSupportUser('Starter')
  orgId = await insertSupportOrg([{userId: customerId}])
  copyAttachments.mockReset()
  copyAttachments.mockImplementation(async (content: JSONContent, threadId: number) =>
    toSupportThreadContent(content, threadId)
  )
})

afterEach(async () => {
  await cleanUpSupportSeeds()
})

afterAll(async () => {
  dataLoader.dispose()
  await pg.destroy()
})

const draftSrc = (name: string) => `${appOrigin}/assets/User/${customerId}/assets/${name}`

const makeStart = (...nodes: JSONContent[]) => ({
  orgId,
  isStaffStart: false,
  draftMessage: parseSupportMessageContent(docOf(...nodes), [
    {scope: 'User', scopeCode: customerId}
  ]),
  newMembers: [{userId: customerId, isStaff: false}] as [{userId: string; isStaff: boolean}],
  authToken: new AuthToken({sub: customerId, tms: []}),
  dataLoader
})

const getOrgThreadIds = async () =>
  (await pg.selectFrom('SupportThread').select('id').where('orgId', '=', orgId).execute()).map(
    ({id}) => id
  )

const isStartLockFree = () =>
  pg.transaction().execute(async (trx) => {
    const {rows} = await sql<{
      isFree: boolean
    }>`SELECT pg_try_advisory_xact_lock(hashtextextended(${`createSupportThread:${customerId}`}, 0)) AS "isFree"`.execute(
      trx
    )
    return rows[0]!.isFree
  })

test('a thread starts with its first message in its own folder', async () => {
  const {threadId, isReplay} = await startSupportThread(
    makeStart(textParagraph('See this'), imageNode(draftSrc('shot.avif')))
  )
  expect(isReplay).toBe(false)
  expect(await getOrgThreadIds()).toEqual([threadId])
  const {content} = await pg
    .selectFrom('SupportMessage')
    .select('content')
    .where('threadId', '=', threadId)
    .executeTakeFirstOrThrow()
  expect(content).toEqual(
    toSupportThreadContent(
      JSON.parse(docOf(textParagraph('See this'), imageNode(draftSrc('shot.avif')))),
      threadId
    )
  )
})

test('attachments are copied with no transaction open, into the folder of the thread made after', async () => {
  const copyMoments: {isStartLockFree: boolean; threadIds: number[]}[] = []
  copyAttachments.mockImplementation(async (content: JSONContent, threadId: number) => {
    copyMoments.push({isStartLockFree: await isStartLockFree(), threadIds: await getOrgThreadIds()})
    return toSupportThreadContent(content, threadId)
  })
  const {threadId} = await startSupportThread(makeStart(imageNode(draftSrc('shot.avif'))))
  expect(copyMoments).toEqual([{isStartLockFree: true, threadIds: []}])
  expect(copyAttachments).toHaveBeenCalledWith(expect.anything(), threadId, expect.anything())
})

test('a copy that fails part way leaves no thread', async () => {
  copyAttachments.mockRejectedValue(
    new GraphQLError('Could not copy parabol asset', {extensions: {code: 'SERVICE_UNAVAILABLE'}})
  )
  await expect(
    startSupportThread(makeStart(imageNode(draftSrc('one.avif')), imageNode(draftSrc('two.avif'))))
  ).rejects.toMatchObject({extensions: {code: 'SERVICE_UNAVAILABLE'}})
  expect(await getOrgThreadIds()).toEqual([])
})

test('the same start sent again makes one thread and copies nothing more', async () => {
  const start = makeStart(textParagraph('Twice'), imageNode(draftSrc('shot.avif')))
  const first = await startSupportThread(start)
  const second = await startSupportThread(start)
  expect(second).toEqual({threadId: first.threadId, isReplay: true})
  expect(copyAttachments).toHaveBeenCalledTimes(1)
  expect(await getOrgThreadIds()).toEqual([first.threadId])
})

test('the same start sent twice at once makes one thread', async () => {
  const start = makeStart(textParagraph('At once'), imageNode(draftSrc('shot.avif')))
  const starts = await Promise.all([startSupportThread(start), startSupportThread(start)])
  expect(new Set(starts.map(({threadId}) => threadId)).size).toBe(1)
  expect(starts.filter(({isReplay}) => isReplay)).toHaveLength(1)
  expect(await getOrgThreadIds()).toEqual([starts[0]!.threadId])
})
