import TeamMemberId from '../../../client/shared/gqlIds/TeamMemberId'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import acceptTeamInvitation from '../acceptTeamInvitation'

const pg = getKysely()
const leadId = `acceptInvitationLead|${generateUID()}`
const memberId = `acceptInvitationMember|${generateUID()}`
const orgId = `acceptInvitationOrg|${generateUID()}`
const teamId = `acceptInvitationTeam|${generateUID()}`
let dataLoader: ReturnType<typeof getNewDataLoader>

const loadTeam = () =>
  pg.selectFrom('Team').selectAll().where('id', '=', teamId).executeTakeFirstOrThrow()

const getMembership = (userId: string) =>
  pg
    .selectFrom('TeamMember')
    .select(['isLead', 'isNotRemoved'])
    .where('id', '=', TeamMemberId.join(teamId, userId))
    .executeTakeFirstOrThrow()

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      [leadId, memberId].map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
  await pg.insertInto('Organization').values({id: orgId, name: 'Accept Invitation Org'}).execute()
  await pg
    .insertInto('OrganizationUser')
    .values([leadId, memberId].map((userId) => ({id: `${orgId}:${userId}`, orgId, userId})))
    .execute()
  await pg
    .insertInto('Team')
    .values({id: teamId, name: 'Accept Invitation Team', orgId, isPublic: true})
    .execute()
}, 30_000)

beforeEach(async () => {
  dataLoader = getNewDataLoader('acceptTeamInvitation.test')
  await pg.deleteFrom('TeamMember').where('teamId', '=', teamId).execute()
  await pg
    .insertInto('TeamMember')
    .values({id: TeamMemberId.join(teamId, leadId), teamId, userId: leadId, isLead: true})
    .execute()
})

afterEach(() => {
  dataLoader.dispose()
})

afterAll(async () => {
  await pg.deleteFrom('TeamMember').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('OrganizationUser').where('orgId', '=', orgId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', [leadId, memberId]).execute()
  await pg.destroy()
})

test('a lead who joins their own team again stays its lead', async () => {
  await acceptTeamInvitation(await loadTeam(), leadId, dataLoader)
  expect(await getMembership(leadId)).toEqual({isLead: true, isNotRemoved: true})
})

test('a new member joins as a member, not a lead', async () => {
  await acceptTeamInvitation(await loadTeam(), memberId, dataLoader)
  expect(await getMembership(memberId)).toEqual({isLead: false, isNotRemoved: true})
  expect(await getMembership(leadId)).toEqual({isLead: true, isNotRemoved: true})
})

test('a former lead who comes back joins as a member, beside the lead who took over', async () => {
  await pg
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(teamId, memberId),
      teamId,
      userId: memberId,
      isLead: true,
      isNotRemoved: false
    })
    .execute()
  await acceptTeamInvitation(await loadTeam(), memberId, dataLoader)
  expect(await getMembership(memberId)).toEqual({isLead: false, isNotRemoved: true})
  expect(await getMembership(leadId)).toEqual({isLead: true, isNotRemoved: true})
})
