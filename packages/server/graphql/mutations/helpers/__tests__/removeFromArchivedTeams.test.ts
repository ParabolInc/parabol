import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import removeFromArchivedTeams from '../removeFromArchivedTeams'

const mockRedisSet = jest.fn<Promise<unknown>, unknown[]>()
// a transaction runs the commands it queued when exec() is called
const mockTransaction = () => {
  const queuedSets: unknown[][] = []
  const transaction: {
    set: (...args: unknown[]) => unknown
    exec: () => Promise<[null, unknown][]>
  } = {
    set: (...args: unknown[]) => {
      queuedSets.push(args)
      return transaction
    },
    exec: async () => {
      const results = await Promise.all(queuedSets.map((args) => mockRedisSet(...args)))
      return results.map((result) => [null, result])
    }
  }
  return transaction
}
jest.mock('../../../../utils/getRedis', () => ({
  __esModule: true,
  default: () => ({multi: () => mockTransaction()})
}))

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
})

afterAll(async () => {
  await pg.deleteFrom('Task').where('id', '=', soloTeamTaskId).execute()
  await pg.deleteFrom('TeamMember').where('teamId', 'in', teamIds).execute()
  await pg.deleteFrom('Team').where('id', 'in', teamIds).execute()
  await pg.deleteFrom('Organization').where('id', 'in', [orgId, otherOrgId]).execute()
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

test('someone stays on the archived teams when their earlier sessions cannot be kept off them', async () => {
  mockRedisSet.mockRejectedValue(new Error('Redis is unavailable'))

  await expect(removeFromArchivedTeams([leadId], orgId)).rejects.toThrow('Redis is unavailable')

  expect(await getMembership(sharedTeamId)).toEqual([
    {userId: leadId, isNotRemoved: true, isLead: true},
    {userId: memberId, isNotRemoved: true, isLead: false}
  ])
  expect(await getMembership(soloTeamId)).toEqual([
    {userId: leadId, isNotRemoved: true, isLead: true}
  ])
})

test('leaving the archived teams of an org hands each lead to a member who stays, keeps their tasks and keeps earlier sessions off them', async () => {
  mockRedisSet.mockResolvedValue('OK')

  await removeFromArchivedTeams([leadId], orgId)

  expect(await getMembership(sharedTeamId)).toEqual([
    {userId: leadId, isNotRemoved: false, isLead: false},
    {userId: memberId, isNotRemoved: true, isLead: true}
  ])
  expect(await getMembership(soloTeamId)).toEqual([
    {userId: leadId, isNotRemoved: false, isLead: false}
  ])
  const soloTeamTasks = await pg
    .selectFrom('Task')
    .select('id')
    .where('teamId', '=', soloTeamId)
    .execute()
  expect(soloTeamTasks).toEqual([{id: soloTeamTaskId}])
  const lostTeamKeys = mockRedisSet.mock.calls.map(([key]) => key)
  expect(lostTeamKeys.sort()).toEqual(
    [`jwt:team:${leadId}:${sharedTeamId}`, `jwt:team:${leadId}:${soloTeamId}`].sort()
  )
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
