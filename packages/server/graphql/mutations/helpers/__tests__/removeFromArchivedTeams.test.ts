import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import removeFromArchivedTeams from '../removeFromArchivedTeams'

const pg = getKysely()
const orgId = generateUID()
const otherOrgId = generateUID()
const leadId = `archivedTeamLead|${generateUID()}`
const memberId = `archivedTeamMember|${generateUID()}`
const userIds = [leadId, memberId]
const sharedTeamId = generateUID()
const soloTeamId = generateUID()
const activeTeamId = generateUID()
const otherOrgTeamId = generateUID()
const soloTeamTaskId = generateUID()

const teams = [
  {id: sharedTeamId, orgId, isArchived: true, memberIds: [leadId, memberId]},
  {id: soloTeamId, orgId, isArchived: true, memberIds: [leadId]},
  {id: activeTeamId, orgId, isArchived: false, memberIds: [leadId, memberId]},
  {id: otherOrgTeamId, orgId: otherOrgId, isArchived: true, memberIds: [leadId, memberId]}
]
const teamIds = teams.map(({id}) => id)

let meetingSummariesPageId: number

const getMembership = (teamId: string) =>
  pg
    .selectFrom('TeamMember')
    .select(['userId', 'isNotRemoved', 'isLead'])
    .where('teamId', '=', teamId)
    .orderBy('createdAt')
    .execute()

beforeAll(async () => {
  await pg
    .insertInto('User')
    .values(
      userIds.map((id) => ({
        id,
        email: `${id}@example.com`,
        picture: 'https://example.com/pic.png',
        preferredName: id
      }))
    )
    .execute()
  await pg
    .insertInto('Organization')
    .values([
      {id: orgId, name: 'Archived Teams Org'},
      {id: otherOrgId, name: 'Other Archived Teams Org'}
    ])
    .execute()
  await pg
    .insertInto('Team')
    .values(teams.map(({id, orgId, isArchived}) => ({id, orgId, isArchived, name: id})))
    .execute()
  for (const {id: teamId, memberIds} of teams) {
    for (const userId of memberIds) {
      // one at a time, so createdAt orders them
      await pg
        .insertInto('TeamMember')
        .values({
          id: TeamMemberId.join(teamId, userId),
          teamId,
          userId,
          isLead: userId === leadId
        })
        .execute()
    }
  }
  await pg
    .insertInto('Task')
    .values({
      id: soloTeamTaskId,
      teamId: soloTeamId,
      createdBy: leadId,
      content: JSON.stringify({type: 'doc', content: []}),
      plaintextContent: 'a task the archived team keeps'
    })
    .execute()
  const {id: pageId} = await pg
    .insertInto('Page')
    .values({userId: leadId, teamId: sharedTeamId, isMeetingTOC: true, sortOrder: 'a0'})
    .returning('id')
    .executeTakeFirstOrThrow()
  meetingSummariesPageId = pageId
  await pg
    .updateTable('Team')
    .set({meetingTOCpageId: pageId})
    .where('id', '=', sharedTeamId)
    .execute()
  await pg.insertInto('PageUserAccess').values({pageId, userId: leadId, role: 'owner'}).execute()
})

afterAll(async () => {
  await pg
    .updateTable('Team')
    .set({meetingTOCpageId: null})
    .where('id', '=', sharedTeamId)
    .execute()
  await pg.deleteFrom('Page').where('id', '=', meetingSummariesPageId).execute()
  await pg.deleteFrom('Task').where('id', '=', soloTeamTaskId).execute()
  await pg.deleteFrom('TeamMember').where('teamId', 'in', teamIds).execute()
  await pg.deleteFrom('Team').where('id', 'in', teamIds).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, otherOrgId]).execute()
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

test('leaving the archived teams of an org hands each lead and Meeting Summaries page to a member who stays, and keeps their tasks', async () => {
  await removeFromArchivedTeams([leadId], orgId)

  expect(await getMembership(sharedTeamId)).toEqual([
    {userId: leadId, isNotRemoved: false, isLead: false},
    {userId: memberId, isNotRemoved: true, isLead: true}
  ])
  const meetingSummariesAccess = await pg
    .selectFrom('PageUserAccess')
    .select(['userId', 'role'])
    .where('pageId', '=', meetingSummariesPageId)
    .execute()
  expect(meetingSummariesAccess).toEqual([{userId: memberId, role: 'owner'}])
  expect(await getMembership(soloTeamId)).toEqual([
    {userId: leadId, isNotRemoved: false, isLead: false}
  ])
  const soloTeamTasks = await pg
    .selectFrom('Task')
    .select('id')
    .where('teamId', '=', soloTeamId)
    .execute()
  expect(soloTeamTasks).toEqual([{id: soloTeamTaskId}])
})

test('leaving the archived teams of an org leaves its active teams and the teams of other orgs alone', async () => {
  expect(await getMembership(activeTeamId)).toEqual([
    {userId: leadId, isNotRemoved: true, isLead: true},
    {userId: memberId, isNotRemoved: true, isLead: false}
  ])
  expect(await getMembership(otherOrgTeamId)).toEqual([
    {userId: leadId, isNotRemoved: true, isLead: true},
    {userId: memberId, isNotRemoved: true, isLead: false}
  ])
})
