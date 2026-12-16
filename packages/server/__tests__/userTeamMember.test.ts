import {sendPublic, signUp} from './common'

const VIEWER_TEAM_MEMBER = `
  query ViewerTeamMember($teamId: ID!, $userId: ID) {
    viewer {
      teamMember(teamId: $teamId, userId: $userId) {
        userId
      }
    }
  }
`

test('a team member the team never had resolves to null without an error', async () => {
  const {teamId, userId, cookie} = await signUp()
  const [viewerOnTeam, strangerOnTeam] = await Promise.all([
    sendPublic({query: VIEWER_TEAM_MEMBER, variables: {teamId}, cookie}),
    sendPublic({query: VIEWER_TEAM_MEMBER, variables: {teamId, userId: 'notOnTheTeam'}, cookie})
  ])
  expect(viewerOnTeam.errors).toBeUndefined()
  expect(viewerOnTeam.data).toEqual({viewer: {teamMember: {userId}}})
  expect(strangerOnTeam.errors).toBeUndefined()
  expect(strangerOnTeam.data).toEqual({viewer: {teamMember: null}})
})
