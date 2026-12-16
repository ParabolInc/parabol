import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import {sendPublic, signUp, toAuthCookie} from './common'

const SIGN_OUT_MUTATION = `
  mutation SignOut {
    signOut
  }
`

const REFRESH_SESSION_MUTATION = `
  mutation RefreshSession {
    refreshSession
  }
`

const ADD_TEAM_MUTATION = `
  mutation AddTeam($newTeam: NewTeamInput!) {
    addTeam(newTeam: $newTeam) {
      team {
        id
      }
    }
  }
`

const VIEWER_QUERY = `
  query Viewer {
    viewer {
      id
    }
  }
`

const toResponseCookie = (setCookie: string) =>
  `__Host-Http-authToken=${setCookie.split('__Host-Http-authToken=')[1]!.split(';')[0]}`

test('Sign out clears cookie', async () => {
  const {cookie} = await signUp()

  const signOut = await sendPublic({
    query: SIGN_OUT_MUTATION,
    variables: {},
    cookie
  })

  expect(signOut).toMatchObject({
    cookie: expect.stringContaining('__Host-Http-authToken=;'),
    data: {
      signOut: true
    }
  })
})

test('Sign out only invalidates the signed-out session', async () => {
  const {userId, teamId} = await signUp()

  // Two separate tokens = two independent sessions (each gets its own jti via randomUUID)
  const session1Token = encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]}))
  const session2Token = encodeAuthToken(new AuthToken({sub: userId, tms: [teamId]}))

  // Both sessions should work before sign out
  const [before1, before2] = await Promise.all([
    sendPublic({query: VIEWER_QUERY, bearerToken: session1Token}),
    sendPublic({query: VIEWER_QUERY, bearerToken: session2Token})
  ])
  expect(before1.data?.viewer?.id).toBe(userId)
  expect(before2.data?.viewer?.id).toBe(userId)

  // Sign out of session 1
  await sendPublic({query: SIGN_OUT_MUTATION, bearerToken: session1Token})

  // Session 1 should now be rejected
  const after1 = await sendPublic({query: VIEWER_QUERY, bearerToken: session1Token})
  expect(after1.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')

  // Session 2 should still work
  const after2 = await sendPublic({query: VIEWER_QUERY, bearerToken: session2Token})
  expect(after2.data?.viewer?.id).toBe(userId)
})

test('A sign-out sent with a token a refresh has since replaced ends the refreshed session', async () => {
  const {userId} = await signUp()
  const replacedCookie = toAuthCookie(new AuthToken({sub: userId, tms: []}))
  const refreshResponse = await sendPublic({
    query: REFRESH_SESSION_MUTATION,
    cookie: replacedCookie
  })
  const refreshedCookie = toResponseCookie(refreshResponse.cookie)
  const beforeSignOut = await sendPublic({query: VIEWER_QUERY, cookie: refreshedCookie})
  expect(beforeSignOut.data?.viewer?.id).toBe(userId)

  await sendPublic({query: SIGN_OUT_MUTATION, cookie: replacedCookie})

  const afterSignOut = await sendPublic({query: VIEWER_QUERY, cookie: refreshedCookie})
  expect(afterSignOut.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')
})

test.each(['the cookie it set', 'the cookie from before it'])(
  'A sign-out after a team change over HTTP, sent with %s, ends the sessions before and after it',
  async (signOutCookieName) => {
    const {userId, teamId, orgId} = await signUp()
    const previousCookie = toAuthCookie(new AuthToken({sub: userId, tms: [teamId]}))
    const addTeamResponse = await sendPublic({
      query: ADD_TEAM_MUTATION,
      variables: {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: false}},
      cookie: previousCookie
    })
    expect(addTeamResponse.errors).toBeUndefined()
    const teamChangeCookie = toResponseCookie(addTeamResponse.cookie)

    const signOutCookie =
      signOutCookieName === 'the cookie it set' ? teamChangeCookie : previousCookie
    await sendPublic({query: SIGN_OUT_MUTATION, cookie: signOutCookie})

    const [previousSession, teamChangeSession] = await Promise.all(
      [previousCookie, teamChangeCookie].map((cookie) => sendPublic({query: VIEWER_QUERY, cookie}))
    )
    expect(previousSession.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')
    expect(teamChangeSession.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')
  }
)

const ADD_ORG_MUTATION = `
  mutation AddOrg($newTeam: NewTeamInput!, $orgName: String!) {
    addOrg(newTeam: $newTeam, orgName: $orgName) {
      team {
        id
      }
    }
  }
`

const INVITE_TO_TEAM_MUTATION = `
  mutation InviteToTeam($teamId: ID!, $invitees: [Email!]!) {
    inviteToTeam(teamId: $teamId, invitees: $invitees) {
      invitees {
        status
      }
    }
  }
`

const ACCEPT_TEAM_INVITATION_MUTATION = `
  mutation AcceptTeamInvitation($invitationToken: ID!) {
    acceptTeamInvitation(invitationToken: $invitationToken) {
      team {
        id
      }
    }
  }
`

const JOIN_TEAM_MUTATION = `
  mutation JoinTeam($teamId: ID!) {
    joinTeam(teamId: $teamId) {
      team {
        id
      }
    }
  }
`

const CREATE_IMPOSTER_TOKEN_MUTATION = `
  mutation CreateImposterToken($userId: ID) {
    createImposterToken(userId: $userId) {
      user {
        id
      }
    }
  }
`

const acceptInvitation = async () => {
  const [owner, invitee] = await Promise.all([signUp(), signUp()])
  await sendPublic({
    query: INVITE_TO_TEAM_MUTATION,
    variables: {teamId: owner.teamId, invitees: [invitee.email]},
    cookie: owner.cookie
  })
  const {token} = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('teamId', '=', owner.teamId)
    .where('email', '=', invitee.email)
    .executeTakeFirstOrThrow()
  const response = await sendPublic({
    query: ACCEPT_TEAM_INVITATION_MUTATION,
    variables: {invitationToken: token},
    cookie: invitee.cookie
  })
  return {owner, invitee, response}
}

const sessionChanges = {
  addOrg: async () => {
    const {cookie} = await signUp()
    const response = await sendPublic({
      query: ADD_ORG_MUTATION,
      variables: {newTeam: {name: 'Team', orgId: '', isPublic: false}, orgName: 'Org'},
      cookie
    })
    return {previousCookie: cookie, response}
  },
  acceptTeamInvitation: async () => {
    const {invitee, response} = await acceptInvitation()
    return {previousCookie: invitee.cookie, response}
  },
  joinTeam: async () => {
    const {owner, response: acceptResponse} = await acceptInvitation()
    const publicTeamResponse = await sendPublic({
      query: ADD_TEAM_MUTATION,
      variables: {newTeam: {name: `Team ${generateUID()}`, orgId: owner.orgId, isPublic: true}},
      cookie: owner.cookie
    })
    const previousCookie = toResponseCookie(acceptResponse.cookie)
    const response = await sendPublic({
      query: JOIN_TEAM_MUTATION,
      variables: {teamId: publicTeamResponse.data.addTeam.team.id},
      cookie: previousCookie
    })
    return {previousCookie, response}
  },
  createImposterToken: async () => {
    const [staff, member] = await Promise.all([signUp(), signUp()])
    const previousCookie = toAuthCookie(
      new AuthToken({sub: staff.userId, tms: [staff.teamId], rol: 'su'})
    )
    const response = await sendPublic({
      query: CREATE_IMPOSTER_TOKEN_MUTATION,
      variables: {userId: member.userId},
      cookie: previousCookie
    })
    return {previousCookie, response}
  }
}

test.each(Object.keys(sessionChanges) as (keyof typeof sessionChanges)[])(
  'A sign-out after %s over HTTP also ends the session the browser had before it',
  async (sessionChangeName) => {
    const {previousCookie, response} = await sessionChanges[sessionChangeName]()
    expect(response.errors).toBeUndefined()
    const beforeSignOut = await sendPublic({query: VIEWER_QUERY, cookie: previousCookie})
    expect(beforeSignOut.errors).toBeUndefined()

    await sendPublic({query: SIGN_OUT_MUTATION, cookie: toResponseCookie(response.cookie)})

    const afterSignOut = await sendPublic({query: VIEWER_QUERY, cookie: previousCookie})
    expect(afterSignOut.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')
  }
)
