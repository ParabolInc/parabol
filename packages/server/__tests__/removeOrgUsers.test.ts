import {sql} from 'kysely'
import ms from 'ms'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {acceptTeamInvitation, sendPublic, signUp} from './common'

const createTeamOfInvitees = async (memberCount: number) => {
  const [owner, ...invitees] = await Promise.all(
    Array.from({length: memberCount + 1}, () => signUp())
  )
  const {cookie, orgId, userId} = owner!
  const created = await sendPublic({
    query: `
      mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) {
        addTeam(newTeam: $newTeam, invitees: $invitees) {
          team {
            id
          }
        }
      }
    `,
    variables: {
      newTeam: {name: `Team ${Date.now()}`, orgId, isPublic: false},
      invitees: invitees.map(({email}) => email)
    },
    cookie
  })
  const teamId: string = created.data.addTeam.team.id
  const members = []
  for (const invitee of invitees) {
    members.push(await acceptTeamInvitation(teamId, invitee))
  }
  const ownerLeft = await sendPublic({
    query: `
      mutation RemoveTeamMember($teamId: ID!, $userId: ID!) {
        removeTeamMember(teamId: $teamId, userId: $userId) {
          __typename
        }
      }
    `,
    variables: {teamId, userId},
    cookie
  })
  expect(ownerLeft.errors).toBeUndefined()
  return {cookie, orgId, teamId, members}
}

const createTask = async (teamId: string, member: {cookie: string; userId: string}) => {
  const created = await sendPublic({
    query: `
      mutation CreateTask($newTask: CreateTaskInput!) {
        createTask(newTask: $newTask) {
          __typename
        }
      }
    `,
    variables: {newTask: {teamId, userId: member.userId, status: 'active'}},
    cookie: member.cookie
  })
  expect(created.errors).toBeUndefined()
}

const removeOrgUsers = async (cookie: string, orgId: string, userIds: string[]) => {
  const removed = await sendPublic({
    query: `
      mutation RemoveOrgUsers($orgId: ID!, $userIds: [ID!]!) {
        removeOrgUsers(orgId: $orgId, userIds: $userIds) {
          __typename
        }
      }
    `,
    variables: {orgId, userIds},
    cookie
  })
  expect(removed.data.removeOrgUsers.__typename).toBe('RemoveOrgUsersPayload')
}

test('Removing the lead with another member hands the lead and their tasks to a member who stays', async () => {
  const {cookie, orgId, teamId, members} = await createTeamOfInvitees(3)
  const [oldestMember, remainingMember, lead] = members
  const promoted = await sendPublic({
    query: `
      mutation PromoteToTeamLead($teamId: ID!, $userId: ID!) {
        promoteToTeamLead(teamId: $teamId, userId: $userId) {
          __typename
        }
      }
    `,
    variables: {teamId, userId: lead!.userId},
    cookie
  })
  expect(promoted.errors).toBeUndefined()
  await createTask(teamId, lead!)
  await createTask(teamId, oldestMember!)

  await removeOrgUsers(cookie, orgId, [lead!.userId, oldestMember!.userId])

  const pg = getKysely()
  const activeMembers = await pg
    .selectFrom('TeamMember')
    .select(['userId', 'isLead'])
    .where('teamId', '=', teamId)
    .where('isNotRemoved', '=', true)
    .execute()
  expect(activeMembers).toEqual([{userId: remainingMember!.userId, isLead: true}])
  const taskOwners = await pg
    .selectFrom('Task')
    .select('userId')
    .where('teamId', '=', teamId)
    .where(sql<boolean>`'archived' != ALL(tags)`)
    .execute()
  expect(taskOwners).toEqual([{userId: remainingMember!.userId}, {userId: remainingMember!.userId}])
}, 15000)

test('Removing every member of a team at once archives it', async () => {
  const {cookie, orgId, teamId, members} = await createTeamOfInvitees(2)

  await removeOrgUsers(
    cookie,
    orgId,
    members.map(({userId}) => userId)
  )

  const team = await getKysely()
    .selectFrom('Team')
    .select('isArchived')
    .where('id', '=', teamId)
    .executeTakeFirstOrThrow()
  expect(team.isArchived).toBe(true)
})

test('Removing someone expires their pending invitations to this org, even when all its teams are archived', async () => {
  const [owner, otherOrgOwner, member] = await Promise.all([signUp(), signUp(), signUp()])
  const {cookie, orgId} = owner
  const {userId, email} = member
  const pg = getKysely()
  await pg.insertInto('OrganizationUser').values({id: generateUID(), orgId, userId}).execute()
  await pg.updateTable('Team').set({isArchived: true}).where('orgId', '=', orgId).execute()
  await pg
    .insertInto('TeamInvitation')
    .values(
      [owner, otherOrgOwner].map((inviter) => ({
        id: generateUID(),
        email,
        invitedBy: inviter.userId,
        teamId: inviter.teamId,
        token: generateUID(),
        expiresAt: new Date(Date.now() + ms('1d'))
      }))
    )
    .execute()

  await removeOrgUsers(cookie, orgId, [userId])

  const invitations = await pg
    .selectFrom('TeamInvitation')
    .select(['teamId', sql<boolean>`"expiresAt" <= CURRENT_TIMESTAMP`.as('isExpired')])
    .where('email', '=', email)
    .orderBy('expiresAt')
    .execute()
  expect(invitations).toEqual([
    {teamId: owner.teamId, isExpired: true},
    {teamId: otherOrgOwner.teamId, isExpired: false}
  ])
})
