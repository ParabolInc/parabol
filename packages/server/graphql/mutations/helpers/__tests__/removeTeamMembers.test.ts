import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import removeTeamMembers from '../removeTeamMembers'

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
  default: () => ({
    multi: () => mockTransaction(),
    publish: async () => 0
  })
}))

const pg = getKysely()
const orgId = generateUID()
const teamId = generateUID()
const leadId = `removalLead|${generateUID()}`
const memberId = `removalMember|${generateUID()}`
const otherMemberId = `removalOtherMember|${generateUID()}`
const userIds = [leadId, memberId, otherMemberId]

const getMembership = () =>
  pg
    .selectFrom('TeamMember')
    .select(['userId', 'isNotRemoved', 'isLead'])
    .where('teamId', '=', teamId)
    .orderBy('createdAt')
    .execute()

const remove = async (departingUserIds: string[]) => {
  const dataLoader = getNewDataLoader('removeTeamMembersTest')
  try {
    return await removeTeamMembers(teamId, departingUserIds, {}, dataLoader)
  } finally {
    dataLoader.dispose()
  }
}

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
  await pg.insertInto('Organization').values({id: orgId, name: 'Removal Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Removal Team', orgId}).execute()
  for (const userId of userIds) {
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
})

afterAll(async () => {
  await pg.deleteFrom('TeamMember').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

test('a removal that cannot keep the earlier sessions off the team is undone, lead and all', async () => {
  mockRedisSet.mockRejectedValue(new Error('Redis is unavailable'))

  await expect(remove([leadId])).rejects.toThrow('Redis is unavailable')

  expect(await getMembership()).toEqual([
    {userId: leadId, isNotRemoved: true, isLead: true},
    {userId: memberId, isNotRemoved: true, isLead: false},
    {userId: otherMemberId, isNotRemoved: true, isLead: false}
  ])
})

test('the sessions someone had before leaving a team are kept off it', async () => {
  mockRedisSet.mockResolvedValue('OK')

  const {removedUserIds} = await remove([memberId])

  expect(removedUserIds).toEqual([memberId])
  expect(mockRedisSet).toHaveBeenCalledTimes(1)
  expect(mockRedisSet).toHaveBeenCalledWith(
    `jwt:team:${memberId}:${teamId}`,
    expect.any(Number),
    'EX',
    expect.any(Number)
  )
  expect(await getMembership()).toEqual([
    {userId: leadId, isNotRemoved: true, isLead: true},
    {userId: memberId, isNotRemoved: false, isLead: false},
    {userId: otherMemberId, isNotRemoved: true, isLead: false}
  ])
})
