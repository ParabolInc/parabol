import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import generateUID from '../../generateUID'
import getKysely from '../../postgres/getKysely'
import safeArchiveTeam from '../safeArchiveTeam'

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
jest.mock('../../utils/getRedis', () => ({
  __esModule: true,
  default: () => ({multi: () => mockTransaction()})
}))

const pg = getKysely()
const orgId = generateUID()
const teamId = generateUID()
const leadId = `archiveLead|${generateUID()}`
const memberId = `archiveMember|${generateUID()}`
const userIds = [leadId, memberId]
const invitationId = generateUID()
const suggestedActionId = generateUID()

const archive = async () => {
  const dataLoader = getNewDataLoader('safeArchiveTeamTest')
  try {
    return await safeArchiveTeam(teamId, dataLoader)
  } finally {
    dataLoader.dispose()
  }
}

const getTeamState = async () => {
  const [{isArchived}, {expiresAt}, {removedAt}] = await Promise.all([
    pg.selectFrom('Team').select('isArchived').where('id', '=', teamId).executeTakeFirstOrThrow(),
    pg
      .selectFrom('TeamInvitation')
      .select('expiresAt')
      .where('id', '=', invitationId)
      .executeTakeFirstOrThrow(),
    pg
      .selectFrom('SuggestedAction')
      .select('removedAt')
      .where('id', '=', suggestedActionId)
      .executeTakeFirstOrThrow()
  ])
  return {
    isArchived,
    isInvitationPending: new Date(expiresAt).getTime() > Date.now(),
    isSuggestedActionRemoved: !!removedAt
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
  await pg.insertInto('Organization').values({id: orgId, name: 'Archive Org'}).execute()
  await pg.insertInto('Team').values({id: teamId, name: 'Archive Team', orgId}).execute()
  await pg
    .insertInto('TeamMember')
    .values(
      userIds.map((userId) => ({
        id: TeamMemberId.join(teamId, userId),
        teamId,
        userId,
        isLead: userId === leadId
      }))
    )
    .execute()
  await pg
    .insertInto('TeamInvitation')
    .values({
      id: invitationId,
      teamId,
      email: `${generateUID()}@example.com`,
      invitedBy: leadId,
      token: generateUID(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    })
    .execute()
  await pg
    .insertInto('SuggestedAction')
    .values({id: suggestedActionId, userId: leadId, teamId, type: 'tryActionMeeting'})
    .execute()
})

afterAll(async () => {
  await pg.deleteFrom('SuggestedAction').where('id', '=', suggestedActionId).execute()
  await pg.deleteFrom('TeamInvitation').where('id', '=', invitationId).execute()
  await pg.deleteFrom('TeamMember').where('teamId', '=', teamId).execute()
  await pg.deleteFrom('Team').where('id', '=', teamId).execute()
  await pg.deleteFrom('Organization').where('id', '=', orgId).execute()
  await pg.deleteFrom('User').where('id', 'in', userIds).execute()
  await pg.destroy()
})

test('an archive that cannot keep its members’ earlier sessions off the team is undone, invitations and suggestions included', async () => {
  mockRedisSet.mockRejectedValue(new Error('Redis is unavailable'))

  await expect(archive()).rejects.toThrow('Redis is unavailable')

  expect(await getTeamState()).toEqual({
    isArchived: false,
    isInvitationPending: true,
    isSuggestedActionRemoved: false
  })
})

test('archiving a team keeps the earlier sessions of every member off it', async () => {
  mockRedisSet.mockResolvedValue('OK')

  const {team} = await archive()

  expect(team?.isArchived).toBe(true)
  expect(await getTeamState()).toEqual({
    isArchived: true,
    isInvitationPending: false,
    isSuggestedActionRemoved: true
  })
  expect(mockRedisSet.mock.calls.map(([key]) => key).sort()).toEqual(
    userIds.map((userId) => `jwt:team:${userId}:${teamId}`).sort()
  )
})
