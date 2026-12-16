import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import {Logger} from '../../utils/Logger'
import publishReal from '../../utils/publish'
import notifyPageMentions, {type PageMention} from '../notifyPageMentions'

jest.mock('../../utils/publish', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../../postgres/getKysely', () => ({
  __esModule: true,
  default: jest.fn(jest.requireActual('../../postgres/getKysely').default)
}))
const publish = jest.mocked(publishReal)
const getKyselySpy = jest.mocked(getKysely)

const suffix = generateUID()
const idOf = (label: string) => `pageMention${label}|${suffix}`

const authorId = idOf('Author')
const orgMateId = idOf('OrgMate')
const secondOrgMateId = idOf('SecondOrgMate')
const plainOrgMateId = idOf('PlainOrgMate')
const outsiderId = idOf('Outsider')
const removedOrgMateId = idOf('RemovedOrgMate')
const leftOrgMateId = idOf('LeftOrgMate')
const departedOrgMateId = idOf('DepartedOrgMate')
const departedAuthorId = idOf('DepartedAuthor')

const flaggedOrgId = idOf('FlaggedOrg')
const plainOrgId = idOf('PlainOrg')
const outsiderOrgId = idOf('OutsiderOrg')

const insertedUserIds: string[] = [
  authorId,
  orgMateId,
  secondOrgMateId,
  plainOrgMateId,
  outsiderId,
  removedOrgMateId,
  leftOrgMateId,
  departedOrgMateId,
  departedAuthorId
]
const insertedPageIds: number[] = []

let warn: jest.SpiedFunction<typeof Logger.warn>

const mentionOf = (mentionedUserId: string, mentionAuthorId = authorId): PageMention => ({
  mentionedUserId,
  authorId: mentionAuthorId
})

const insertUsers = (userIds: string[], isRemovedUserIds: string[] = []) =>
  getKysely()
    .insertInto('User')
    .values(
      userIds.map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id,
        isRemoved: isRemovedUserIds.includes(id)
      }))
    )
    .execute()

const insertMemberships = (orgId: string, userIds: string[], leftUserIds: string[] = []) =>
  getKysely()
    .insertInto('OrganizationUser')
    .values(
      userIds.map((userId) => ({
        id: `${orgId}:${userId}`,
        orgId,
        userId,
        role: null,
        removedAt: leftUserIds.includes(userId) ? new Date() : null
      }))
    )
    .execute()

const insertPage = async (deletedAt: Date | null = null) => {
  const {id} = await getKysely()
    .insertInto('Page')
    .values({userId: authorId, sortOrder: generateUID(), deletedAt})
    .returning('id')
    .executeTakeFirstOrThrow()
  insertedPageIds.push(id)
  return id
}

const mentionRowsOn = (pageId: number) =>
  getKysely()
    .selectFrom('Notification')
    .selectAll()
    .where('type', '=', 'PAGE_MENTIONED')
    .where('pageId', '=', pageId)
    .orderBy('createdAt')
    .orderBy('id')
    .execute()

beforeAll(async () => {
  const pg = getKysely()
  await insertUsers(insertedUserIds, [removedOrgMateId])
  await pg
    .insertInto('Organization')
    .values([flaggedOrgId, plainOrgId, outsiderOrgId].map((id) => ({id, name: id})))
    .execute()
  await pg
    .insertInto('FeatureFlagOwner')
    .values([flaggedOrgId, outsiderOrgId].map((orgId) => ({featureName: 'Notifications', orgId})))
    .execute()
  await insertMemberships(
    flaggedOrgId,
    [
      authorId,
      orgMateId,
      secondOrgMateId,
      removedOrgMateId,
      leftOrgMateId,
      departedOrgMateId,
      departedAuthorId
    ],
    [leftOrgMateId, departedOrgMateId, departedAuthorId]
  )
  await insertMemberships(plainOrgId, [authorId, plainOrgMateId, leftOrgMateId])
  await insertMemberships(outsiderOrgId, [outsiderId, departedOrgMateId])
})

beforeEach(() => {
  warn = jest.spyOn(Logger, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warn.mockRestore()
})

afterAll(async () => {
  const pg = getKysely()
  const orgIds = [flaggedOrgId, plainOrgId, outsiderOrgId]
  await pg.deleteFrom('Page').where('id', 'in', insertedPageIds).execute()
  await pg.deleteFrom('FeatureFlagOwner').where('orgId', 'in', orgIds).execute()
  await pg.deleteFrom('OrganizationUser').where('orgId', 'in', orgIds).execute()
  await pg.deleteFrom('Organization').where('id', 'in', orgIds).execute()
  await pg.deleteFrom('User').where('id', 'in', insertedUserIds).execute()
  await pg.destroy()
})

test('an org-mate is notified, credited to the author', async () => {
  const pageId = await insertPage()

  const insertedRows = await notifyPageMentions(pageId, [mentionOf(orgMateId)])

  const rows = await mentionRowsOn(pageId)
  expect(rows).toMatchObject([
    {type: 'PAGE_MENTIONED', userId: orgMateId, pageId, authorId, status: 'UNREAD'}
  ])
  expect(insertedRows.map(({id}) => id)).toEqual(rows.map(({id}) => id))
  expect(publish).toHaveBeenCalledTimes(1)
  expect(publish).toHaveBeenCalledWith(
    SubscriptionChannel.NOTIFICATION,
    orgMateId,
    'AddedNotification',
    {addedNotificationId: rows[0]!.id},
    {mutatorId: undefined}
  )
})

test('the author is never notified of their own mention', async () => {
  const pageId = await insertPage()

  await expect(notifyPageMentions(pageId, [mentionOf(authorId)])).resolves.toEqual([])

  expect(await mentionRowsOn(pageId)).toEqual([])
  expect(publish).not.toHaveBeenCalled()
})

test('a removed user is not notified', async () => {
  const pageId = await insertPage()

  await expect(notifyPageMentions(pageId, [mentionOf(removedOrgMateId)])).resolves.toEqual([])

  expect(await mentionRowsOn(pageId)).toEqual([])
})

test("someone outside the author's organizations is not notified", async () => {
  const pageId = await insertPage()

  await expect(
    notifyPageMentions(pageId, [mentionOf(outsiderId), mentionOf(leftOrgMateId)])
  ).resolves.toEqual([])

  expect(await mentionRowsOn(pageId)).toEqual([])
  expect(publish).not.toHaveBeenCalled()
})

test('someone who left the only organization they shared with the author is not notified', async () => {
  const pageId = await insertPage()

  await expect(notifyPageMentions(pageId, [mentionOf(departedOrgMateId)])).resolves.toEqual([])

  expect(await mentionRowsOn(pageId)).toEqual([])
})

test('a mention by someone who has left the organization notifies nobody', async () => {
  const pageId = await insertPage()

  await expect(
    notifyPageMentions(pageId, [mentionOf(orgMateId, departedAuthorId)])
  ).resolves.toEqual([])

  expect(await mentionRowsOn(pageId)).toEqual([])
})

test('an org-mate whose organizations lack the Notifications flag is not notified', async () => {
  const pageId = await insertPage()

  await expect(notifyPageMentions(pageId, [mentionOf(plainOrgMateId)])).resolves.toEqual([])

  expect(await mentionRowsOn(pageId)).toEqual([])
})

test('an unread mention from the same author on the same Page holds back another', async () => {
  const pageId = await insertPage()

  const firstRows = await notifyPageMentions(pageId, [mentionOf(orgMateId)])
  expect(firstRows).toHaveLength(1)

  await expect(notifyPageMentions(pageId, [mentionOf(orgMateId)])).resolves.toEqual([])
  expect(await mentionRowsOn(pageId)).toHaveLength(1)

  await getKysely()
    .updateTable('Notification')
    .set({status: 'READ'})
    .where('id', '=', firstRows[0]!.id)
    .execute()
  const nextRows = await notifyPageMentions(pageId, [mentionOf(orgMateId)])

  expect(nextRows).toHaveLength(1)
  expect(nextRows[0]!.id).not.toBe(firstRows[0]!.id)
  expect(await mentionRowsOn(pageId)).toHaveLength(2)
})

test("another author's unread mention doesn't hold one back", async () => {
  const pageId = await insertPage()
  await getKysely()
    .insertInto('Notification')
    .values({
      id: generateUID(),
      type: 'PAGE_MENTIONED',
      userId: orgMateId,
      pageId,
      authorId: secondOrgMateId
    })
    .execute()

  const insertedRows = await notifyPageMentions(pageId, [mentionOf(orgMateId)])

  expect(insertedRows).toMatchObject([{userId: orgMateId, authorId}])
  expect(await mentionRowsOn(pageId)).toHaveLength(2)
})

test('a Page in the Trash notifies nobody', async () => {
  const pageId = await insertPage(new Date())

  await expect(notifyPageMentions(pageId, [mentionOf(orgMateId)])).resolves.toEqual([])

  expect(await mentionRowsOn(pageId)).toEqual([])
  expect(publish).not.toHaveBeenCalled()
})

test('at most 50 people are notified per save, and the rest are logged', async () => {
  const crowdUserIds = Array.from({length: 60}, (_, index) => idOf(`Crowd${index}`))
  insertedUserIds.push(...crowdUserIds)
  await insertUsers(crowdUserIds)
  await insertMemberships(flaggedOrgId, crowdUserIds)
  const pageId = await insertPage()

  const insertedRows = await notifyPageMentions(
    pageId,
    crowdUserIds.map((id) => mentionOf(id))
  )

  expect(insertedRows.map(({userId}) => userId)).toEqual(crowdUserIds.slice(0, 50))
  expect(await mentionRowsOn(pageId)).toHaveLength(50)
  expect(publish).toHaveBeenCalledTimes(50)
  expect(warn).toHaveBeenCalledTimes(1)
  expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\b10\b/))
  expect(warn).toHaveBeenCalledWith(expect.stringContaining(`${pageId}`))
})

test('under the limit nothing is logged', async () => {
  const pageId = await insertPage()

  await notifyPageMentions(pageId, [mentionOf(orgMateId)])

  expect(warn).not.toHaveBeenCalled()
})

test('two authors in one save are each credited', async () => {
  const pageId = await insertPage()

  const insertedRows = await notifyPageMentions(pageId, [
    mentionOf(orgMateId, authorId),
    mentionOf(secondOrgMateId, orgMateId)
  ])

  expect(insertedRows).toMatchObject([
    {userId: orgMateId, authorId},
    {userId: secondOrgMateId, authorId: orgMateId}
  ])
})

test('the same person mentioned twice by one author is notified once', async () => {
  const pageId = await insertPage()

  await notifyPageMentions(pageId, [mentionOf(orgMateId), mentionOf(orgMateId)])

  expect(await mentionRowsOn(pageId)).toHaveLength(1)
})

test('no mentions does nothing', async () => {
  const pageId = await insertPage()
  getKyselySpy.mockClear()

  await expect(notifyPageMentions(pageId, [])).resolves.toEqual([])

  expect(getKyselySpy).not.toHaveBeenCalled()
  expect(publish).not.toHaveBeenCalled()
})
