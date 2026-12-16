import type {GraphQLResolveInfo} from 'graphql'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import {updatePageAccessTable} from '../../../../postgres/updatePageAccessTable'
import {CipherId} from '../../../../utils/CipherId'
import type {GQLContext} from '../../../graphql'
import type {PageRoleEnum, PageSubjectEnum} from '../../resolverTypes'
import updatePageAccess from '../updatePageAccess'

const mockSendEmail = jest.fn(async () => true)
jest.mock('../../../../email/getMailManager', () => ({
  __esModule: true,
  default: () => ({sendEmail: mockSendEmail})
}))
jest.mock('../../../../utils/tiptap/revalidateYjsConnections', () => ({
  revalidateYjsConnections: async () => {}
}))
jest.mock('../../../../utils/publishPageNotification', () => ({
  publishPageNotification: async () => {}
}))

const pg = getKysely()
const ownerId = `updatePageAccess|${generateUID()}`
const requesterId = `updatePageAccessRequester|${generateUID()}`
const orgId = `updatePageAccessOrg${generateUID()}`
const teamId = `updatePageAccessTeam${generateUID()}`
const info = {} as GraphQLResolveInfo

const resolve = updatePageAccess
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const makePage = async () => {
  const {id} = await pg
    .insertInto('Page')
    .values({userId: ownerId, sortOrder: ''})
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('PageUserAccess')
    .values({pageId: id, userId: ownerId, role: 'owner'})
    .execute()
  await updatePageAccessTable(pg, id, {skipDeleteOld: true})
  return id
}

const makeLinkedChildPage = async (parentPageId: number) => {
  const {id} = await pg
    .insertInto('Page')
    .values({userId: ownerId, sortOrder: '', parentPageId, isParentLinked: true})
    .returning('id')
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('PageUserAccess')
    .values({pageId: id, userId: ownerId, role: 'owner'})
    .execute()
  await updatePageAccessTable(pg, id, {skipDeleteOld: true})
  return id
}

const setSubjectRole = async (
  pageId: number,
  subjectType: PageSubjectEnum,
  subjectId: string,
  role: PageRoleEnum | null
) => {
  const dataLoader = getNewDataLoader('updatePageAccess.test')
  const context = {authToken: {sub: ownerId}, dataLoader, socketId: 'socket1'} as GQLContext
  await resolve(
    {},
    {
      pageId: CipherId.toClient(pageId, 'page'),
      subjectType,
      subjectId,
      role,
      unlinkApproved: false
    },
    context,
    info
  )
  dataLoader.dispose()
}

const setRequesterRole = (pageId: number, role: PageRoleEnum | null) =>
  setSubjectRole(pageId, 'user', requesterId, role)

const requestAccess = (pageId: number, role: PageRoleEnum) =>
  pg.insertInto('PageAccessRequest').values({pageId, userId: requesterId, role}).execute()

const getRequesterAccess = async (pageIds: number[]) => {
  const [sharedRoles, effectiveRoles, pendingRequests] = await Promise.all([
    pg
      .selectFrom('PageUserAccess')
      .select(['pageId', 'role'])
      .where('userId', '=', requesterId)
      .where('pageId', 'in', pageIds)
      .orderBy('pageId')
      .execute(),
    pg
      .selectFrom('PageAccess')
      .select(['pageId', 'role'])
      .where('userId', '=', requesterId)
      .where('pageId', 'in', pageIds)
      .orderBy('pageId')
      .execute(),
    pg
      .selectFrom('PageAccessRequest')
      .select('pageId')
      .where('userId', '=', requesterId)
      .where('pageId', 'in', pageIds)
      .execute()
  ])
  return {sharedRoles, effectiveRoles, pendingRequests}
}

const shareExternally = (pageId: number, subjectId: string) => {
  const dataLoader = getNewDataLoader('updatePageAccess.test')
  const context = {authToken: {sub: ownerId}, dataLoader, socketId: 'socket1'} as GQLContext
  return resolve(
    {},
    {
      pageId: CipherId.toClient(pageId, 'page'),
      subjectType: 'external',
      subjectId,
      role: 'viewer'
    },
    context,
    info
  )
}

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [ownerId, requesterId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Update Page Access Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Update Page Access Team', orgId}).execute()
})

afterAll(async () => {
  await pg.deleteFrom('Page').where('userId', '=', ownerId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [ownerId, requesterId]).execute()
  await pg.destroy()
})

test('sharing the public link sends no invitation', async () => {
  const pageId = await makePage()

  await shareExternally(pageId, '*')

  const publicAccess = await pg
    .selectFrom('PageExternalAccess')
    .select('role')
    .where('pageId', '=', pageId)
    .where('email', '=', '*')
    .executeTakeFirst()
  expect(publicAccess?.role).toBe('viewer')
  expect(mockSendEmail).not.toHaveBeenCalled()
}, 30_000)

test('sharing with an email address that has no account sends it an invitation', async () => {
  const pageId = await makePage()
  const inviteeEmail = `invitee-${generateUID().toLowerCase()}@example.com`

  await shareExternally(pageId, inviteeEmail)

  expect(mockSendEmail).toHaveBeenCalledTimes(1)
  expect(mockSendEmail).toHaveBeenCalledWith(expect.objectContaining({to: inviteeEmail}))
}, 30_000)

test('denying a request keeps the access the requester already had on a linked child Page', async () => {
  const parentPageId = await makePage()
  const childPageId = await makeLinkedChildPage(parentPageId)
  await setRequesterRole(childPageId, 'editor')
  await requestAccess(parentPageId, 'viewer')

  await setRequesterRole(parentPageId, null)

  const childPage = await pg
    .selectFrom('Page')
    .select('isParentLinked')
    .where('id', '=', childPageId)
    .executeTakeFirstOrThrow()
  expect(childPage.isParentLinked).toBe(true)
  expect(await getRequesterAccess([parentPageId, childPageId])).toEqual({
    sharedRoles: [{pageId: childPageId, role: 'editor'}],
    effectiveRoles: [{pageId: childPageId, role: 'editor'}],
    pendingRequests: []
  })
})

test('denying someone the Page already lists still removes them from it and its linked child Pages', async () => {
  const parentPageId = await makePage()
  const childPageId = await makeLinkedChildPage(parentPageId)
  await setRequesterRole(parentPageId, 'viewer')
  await requestAccess(parentPageId, 'editor')

  await setRequesterRole(parentPageId, null)

  expect(await getRequesterAccess([parentPageId, childPageId])).toEqual({
    sharedRoles: [],
    effectiveRoles: [],
    pendingRequests: []
  })
})

test('removing a team the Page does not list still clears it from linked child Pages, as before', async () => {
  const parentPageId = await makePage()
  const childPageId = await makeLinkedChildPage(parentPageId)
  await pg
    .insertInto('PageTeamAccess')
    .values({pageId: childPageId, teamId, role: 'viewer'})
    .execute()

  await setSubjectRole(parentPageId, 'team', teamId, null)

  const teamAccess = await pg
    .selectFrom('PageTeamAccess')
    .select('pageId')
    .where('teamId', '=', teamId)
    .execute()
  expect(teamAccess).toEqual([])
})
