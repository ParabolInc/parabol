import {randomUUIDv7} from 'crypto'
import getKysely from '../postgres/getKysely'
import type {Orguserroleenum} from '../postgres/types/pg'
import {addTeammate, sendPublic, signUp} from './common'

const TEAM_BASICS = `
  query TeamBasics($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        id
        name
        tier
        isViewerOnTeam
        isViewerLead
        viewerTeamMember { id }
        teamLead { id }
        teamMembers { id }
      }
    }
  }
`

const TEAM_LAST_MEETING_TYPE = `
  query TeamLastMeetingType($teamId: ID!) {
    viewer {
      team(teamId: $teamId) { lastMeetingType }
    }
  }
`

const TEAM_MEETING_SETTINGS = `
  query TeamMeetingSettings($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        meetingSettings(meetingType: retrospective) { id }
      }
    }
  }
`

const ARCHIVE_TEAM = `mutation ArchiveTeam($teamId: ID!) { archiveTeam(teamId: $teamId) { __typename } }`
const PROMOTE_TO_TEAM_LEAD = `mutation PromoteToTeamLead($teamId: ID!, $userId: ID!) { promoteToTeamLead(teamId: $teamId, userId: $userId) { __typename } }`
const REMOVE_TEAM_MEMBER = `mutation RemoveTeamMember($teamId: ID!, $userId: ID!) { removeTeamMember(teamId: $teamId, userId: $userId) { __typename } }`
const TOGGLE_TEAM_PRIVACY = `mutation ToggleTeamPrivacy($teamId: ID!) { toggleTeamPrivacy(teamId: $teamId) { __typename } }`
const TOGGLE_AI_FEATURES = `mutation ToggleAIFeatures($orgId: ID!) { toggleAIFeatures(orgId: $orgId) { __typename } }`

const addOrgUser = async (orgId: string, userId: string, role: Orguserroleenum | null) => {
  await getKysely()
    .insertInto('OrganizationUser')
    .values({id: randomUUIDv7(), orgId, userId, role})
    .execute()
}

const readTeamState = (teamId: string, userId: string) =>
  getKysely()
    .selectFrom('Team')
    .innerJoin('Organization', 'Organization.id', 'Team.orgId')
    .innerJoin('TeamMember', 'TeamMember.teamId', 'Team.id')
    .select(['isArchived', 'isPublic', 'useAI', 'isLead', 'isNotRemoved'])
    .where('Team.id', '=', teamId)
    .where('TeamMember.userId', '=', userId)
    .executeTakeFirstOrThrow()

test('an org leader reads the basics of a team they are not on', async () => {
  const member = await signUp()
  const leader = await signUp()
  await addOrgUser(member.orgId, leader.userId, 'BILLING_LEADER')

  const res = await sendPublic({
    query: TEAM_BASICS,
    variables: {teamId: member.teamId},
    cookie: leader.cookie
  })
  expect(res.errors).toBeUndefined()
  const {team} = res.data.viewer
  expect(team.id).toBe(member.teamId)
  expect(team.name).toBeTruthy()
  expect(team.isViewerOnTeam).toBe(false)
  expect(team.isViewerLead).toBe(false)
  // the leader has no seat on the team, which is a null team member & not a lookup failure
  expect(team.viewerTeamMember).toBeNull()
  // administering the team means seeing who is on it
  expect(team.teamLead.id).toBeTruthy()
  expect(team.teamMembers).toHaveLength(1)
})

test.each([
  ['lastMeetingType', TEAM_LAST_MEETING_TYPE],
  ['meetingSettings', TEAM_MEETING_SETTINGS]
])('an org leader cannot read Team.%s of a team they are not on', async (_field, query) => {
  const member = await signUp()
  const leader = await signUp()
  await addOrgUser(member.orgId, leader.userId, 'BILLING_LEADER')

  const res = await sendPublic({
    query,
    variables: {teamId: member.teamId},
    cookie: leader.cookie
  })
  expect(res.errors).toBeTruthy()
  expect(res.data.viewer.team).toBeNull()
})

test.each([
  ['lastMeetingType', TEAM_LAST_MEETING_TYPE],
  ['meetingSettings', TEAM_MEETING_SETTINGS]
])('a team member still reads Team.%s', async (_field, query) => {
  const member = await signUp()

  const res = await sendPublic({
    query,
    variables: {teamId: member.teamId},
    cookie: member.cookie
  })
  expect(res.errors).toBeUndefined()
  expect(res.data.viewer.team).toBeTruthy()
})

test.each([
  ['archiveTeam', ARCHIVE_TEAM, {isArchived: true}],
  ['promoteToTeamLead', PROMOTE_TO_TEAM_LEAD, {isLead: true}],
  ['removeTeamMember', REMOVE_TEAM_MEMBER, {isNotRemoved: false}],
  ['toggleTeamPrivacy', TOGGLE_TEAM_PRIVACY, {isPublic: true}],
  ['toggleAIFeatures', TOGGLE_AI_FEATURES, {useAI: false}]
])(
  'a billing leader cannot use %s, but an org admin who is not on the team can',
  async (_field, query, stateChange) => {
    const [lead, billingLeader, orgAdmin] = await Promise.all([signUp(), signUp(), signUp()])
    const {teamId, orgId} = lead
    const {userId} = await addTeammate(teamId)
    await addOrgUser(orgId, billingLeader.userId, 'BILLING_LEADER')
    await addOrgUser(orgId, orgAdmin.userId, 'ORG_ADMIN')
    await getKysely().updateTable('Team').set({isPublic: false}).where('id', '=', teamId).execute()
    const variables = {teamId, userId, orgId}
    const initialState = await readTeamState(teamId, userId)

    const billingLeaderRes = await sendPublic({query, variables, cookie: billingLeader.cookie})
    expect(billingLeaderRes.errors).toMatchObject([{extensions: {code: 'FORBIDDEN'}}])
    expect(await readTeamState(teamId, userId)).toEqual(initialState)

    const orgAdminRes = await sendPublic({query, variables, cookie: orgAdmin.cookie})
    expect(orgAdminRes.errors).toBeUndefined()
    expect(await readTeamState(teamId, userId)).toEqual({...initialState, ...stateChange})
  }
)
