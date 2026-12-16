import {SubscriptionChannel} from 'parabol-client/types/constEnums'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import getPubSub from '../utils/getPubSub'
import getRedis from '../utils/getRedis'
import {
  acceptTeamInvitation,
  createPatBearerToken,
  getTestEmail,
  HOST,
  PROTOCOL,
  sendIntranet,
  sendPublic,
  signUp
} from './common'
import {type Auth, send, type TestUser, tokenFor} from './notificationFixtures'

// each test signs people up and runs several invitation and removal flows
jest.setTimeout(30_000)

afterAll(async () => {
  const {publisher, subscriber} = getPubSub()
  await Promise.all([publisher.quit(), subscriber.quit(), getRedis().quit()])
  await getKysely().destroy()
})

const TEAM = `
  query TeamAccessChangesTeam($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        id
      }
    }
  }
`

const INVITE_LINK = `
  query TeamAccessChangesInviteLink($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        massInvitation {
          id
        }
      }
    }
  }
`

const CREATE_TASK = `
  mutation TeamAccessChangesCreateTask($newTask: CreateTaskInput!) {
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

const INVITE_TO_TEAM = `
  mutation TeamAccessChangesInviteToTeam($teamId: ID!, $invitees: [Email!]!) {
    inviteToTeam(teamId: $teamId, invitees: $invitees) {
      __typename
    }
  }
`

const REMOVE_ORG_USERS = `
  mutation TeamAccessChangesRemoveOrgUsers($orgId: ID!, $userIds: [ID!]!) {
    removeOrgUsers(orgId: $orgId, userIds: $userIds) {
      __typename
    }
  }
`

const ARCHIVE_TEAM = `
  mutation TeamAccessChangesArchiveTeam($teamId: ID!) {
    archiveTeam(teamId: $teamId) {
      __typename
    }
  }
`

const ADD_TEAM = `
  mutation TeamAccessChangesAddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) {
    addTeam(newTeam: $newTeam, invitees: $invitees) {
      team {
        id
      }
    }
  }
`

const JOIN_TEAM_AND_CREATE_TASK = `
  mutation TeamAccessChangesJoinTeamAndCreateTask($teamId: ID!, $newTask: CreateTaskInput!) {
    joinTeam(teamId: $teamId) {
      team {
        id
      }
    }
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

const VIEWER_TEAMS = `
  query TeamAccessChangesViewerTeams {
    viewer {
      teams {
        id
      }
    }
  }
`

const TEAMS_INCLUDING_ARCHIVED = `
  query TeamAccessChangesTeamsIncludingArchived {
    viewer {
      teams(includeArchived: true) {
        id
        teamLead {
          userId
        }
      }
    }
  }
`

const SET_ORG_USER_ROLE = `
  mutation TeamAccessChangesSetOrgUserRole($orgId: ID!, $userId: ID!, $role: OrgUserRole) {
    setOrgUserRole(orgId: $orgId, userId: $userId, role: $role) {
      __typename
    }
  }
`

const UPLOAD_USER_ASSET = `
  mutation TeamAccessChangesUploadUserAsset($file: File!, $scope: AssetScopeEnum!, $scopeKey: ID!) {
    uploadUserAsset(file: $file, scope: $scope, scopeKey: $scopeKey) {
      url
    }
  }
`

const SIGN_OUT = `
  mutation TeamAccessChangesSignOut {
    signOut
  }
`

const REFRESH_SESSION = `
  mutation TeamAccessChangesRefreshSession {
    refreshSession
  }
`

const SERVER_COOKIE = '__Host-Http-authToken='
const tokenOf = (cookie: string) => cookie.split(SERVER_COOKIE)[1]!.split(';')[0]!

const FULL_ACCESS = {canRead: true, canMakeInviteLink: true, canCreateTask: true, canInvite: true}

// what a session can do with a team: read it, make an invite link for it, add a task to it and invite someone to it
const getTeamAccess = async (auth: Auth, teamId: string) => {
  const [team, inviteLink, task, invitation] = await Promise.all([
    sendPublic({query: TEAM, variables: {teamId}, ...auth}),
    sendPublic({query: INVITE_LINK, variables: {teamId}, ...auth}),
    sendPublic({query: CREATE_TASK, variables: {newTask: {teamId, status: 'active'}}, ...auth}),
    sendPublic({query: INVITE_TO_TEAM, variables: {teamId, invitees: [getTestEmail()]}, ...auth})
  ])
  return {
    canRead: team.data?.viewer?.team?.id === teamId,
    canMakeInviteLink: !!inviteLink.data?.viewer?.team?.massInvitation?.id,
    canCreateTask: !!task.data?.createTask?.task?.id,
    canInvite: !invitation.errors && !!invitation.data?.inviteToTeam
  }
}

const inviteToTeam = (owner: TestUser, teamId: string, invitee: TestUser) =>
  send(INVITE_TO_TEAM, {teamId, invitees: [invitee.email]}, {cookie: owner.cookie})

const joinTeam = async (owner: TestUser, member: TestUser) => {
  await inviteToTeam(owner, owner.teamId, member)
  return acceptTeamInvitation(owner.teamId, member)
}

// the cookie that adds a team doesn't list it, so the people to invite are invited as it's added
const addTeam = async (cookie: string, orgId: string, invitees?: string[]) => {
  const addTeamData = await send(
    ADD_TEAM,
    {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: true}, invitees},
    {cookie}
  )
  return addTeamData.addTeam.team.id as string
}

const makeBillingLeader = async (orgId: string, userId: string) => {
  const roleChange = await sendIntranet({
    query: SET_ORG_USER_ROLE,
    variables: {orgId, userId, role: 'BILLING_LEADER'}
  })
  expect(roleChange.errors).toBeUndefined()
}

// the team ids published to the person's sockets while the change runs
const getTeamIdsPublishedTo = async <T>(userId: string, change: () => Promise<T>) => {
  const subscription = await getPubSub().subscribe([
    `${SubscriptionChannel.NOTIFICATION}.${userId}`
  ])
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const readTeamIds = async (): Promise<string[] | null> => {
    const {value, done} = await subscription.next()
    if (done) return null
    const subscriptionPayload = value.rootValue.notificationSubscription
    return subscriptionPayload.fieldName === 'AuthTokenPayload'
      ? subscriptionPayload.AuthTokenPayload.tms
      : readTeamIds()
  }
  try {
    const changeResult = await change()
    const timeout = new Promise<null>((resolve) => {
      timeoutId = setTimeout(resolve, 3000, null)
    })
    return {changeResult, publishedTeamIds: await Promise.race([readTeamIds(), timeout])}
  } finally {
    clearTimeout(timeoutId)
    await subscription.return()
  }
}

test('removing someone from an organization ends their memberships of its archived teams', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const archivedTeamId = await addTeam(owner.cookie, owner.orgId, [member.email])
  await acceptTeamInvitation(archivedTeamId, member)
  await send(ARCHIVE_TEAM, {teamId: archivedTeamId}, {cookie: owner.cookie})

  await send(
    REMOVE_ORG_USERS,
    {orgId: owner.orgId, userIds: [member.userId]},
    {cookie: owner.cookie}
  )

  const teamsAfterRemoval = await send(
    TEAMS_INCLUDING_ARCHIVED,
    {},
    {bearerToken: await tokenFor(member.userId)}
  )
  expect(teamsAfterRemoval.viewer.teams.map(({id}: {id: string}) => id)).toEqual([member.teamId])
})

test('removing the lead of an archived team from its organization leaves the team a lead that the members who stay can load', async () => {
  const lead = await signUp()
  const member = await joinTeam(lead, await signUp())
  await makeBillingLeader(lead.orgId, member.userId)
  await send(ARCHIVE_TEAM, {teamId: lead.teamId}, {cookie: lead.cookie})

  await send(REMOVE_ORG_USERS, {orgId: lead.orgId, userIds: [lead.userId]}, {cookie: member.cookie})

  const memberTeams = await sendPublic({
    query: TEAMS_INCLUDING_ARCHIVED,
    bearerToken: await tokenFor(member.userId)
  })
  expect(memberTeams.errors).toBeUndefined()
  expect(memberTeams.data.viewer.teams).toContainEqual({
    id: lead.teamId,
    teamLead: {userId: member.userId}
  })
  const leadTeams = await send(
    TEAMS_INCLUDING_ARCHIVED,
    {},
    {bearerToken: await tokenFor(lead.userId)}
  )
  expect(leadTeams.viewer.teams.map(({id}: {id: string}) => id)).not.toContain(lead.teamId)
})

const joiningCredentials = [
  ['a session', async (member: TestUser): Promise<Auth> => ({cookie: member.cookie})],
  [
    'an access token',
    async (member: TestUser): Promise<Auth> => ({
      bearerToken: await createPatBearerToken(
        member.cookie,
        ['USERS_READ', 'TEAMS_READ', 'TEAMS_WRITE', 'TASKS_WRITE'],
        {grantedOrgIds: null, grantedTeamIds: null, grantedPageIds: null}
      )
    })
  ]
] as const

test.each(joiningCredentials)(
  '%s that joins an archived team cannot use it in the same request',
  async (_, getCredential) => {
    const owner = await signUp()
    const member = await joinTeam(owner, await signUp())
    const credential = await getCredential(member)
    await send(ARCHIVE_TEAM, {teamId: owner.teamId}, {cookie: owner.cookie})

    const joinAndCreateResponse = await sendPublic({
      query: JOIN_TEAM_AND_CREATE_TASK,
      variables: {teamId: owner.teamId, newTask: {teamId: owner.teamId, status: 'active'}},
      ...credential
    })

    expect(joinAndCreateResponse.data?.createTask?.task?.id).toBeUndefined()
  }
)

test('an access token limited to one organization adds a team there without changing what the browser can use, and stays limited', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const limitedToken = await createPatBearerToken(
    member.cookie,
    ['USERS_READ', 'TEAMS_READ', 'TEAMS_WRITE'],
    // like the client's grants for a token limited to an organization; no team list would grant every team
    {grantedOrgIds: [member.orgId], grantedTeamIds: [], grantedPageIds: null}
  )

  const {changeResult: addTeamResponse, publishedTeamIds} = await getTeamIdsPublishedTo(
    member.userId,
    () =>
      sendPublic({
        query: ADD_TEAM,
        variables: {newTeam: {name: `Team ${generateUID()}`, orgId: member.orgId, isPublic: false}},
        bearerToken: limitedToken
      })
  )

  expect(addTeamResponse.errors).toBeUndefined()
  expect(addTeamResponse.cookie).toBeUndefined()
  const newTeamId = addTeamResponse.data.addTeam.team.id as string
  expect(publishedTeamIds?.sort()).toEqual([member.teamId, owner.teamId, newTeamId].sort())
  expect(await getTeamAccess(member, owner.teamId)).toEqual(FULL_ACCESS)
  const tokenTeams = await send(VIEWER_TEAMS, {}, {bearerToken: limitedToken})
  expect(tokenTeams.viewer.teams.map(({id}: {id: string}) => id).sort()).toEqual(
    [member.teamId, newTeamId].sort()
  )
})

const uploadTeamAsset = async (cookie: string, teamId: string) => {
  const uploadResponse = await sendPublic({
    query: UPLOAD_USER_ASSET,
    variables: {file: null, scope: 'Team', scopeKey: teamId},
    uploadables: {file: new File(['hello'], 'notes.txt', {type: 'text/plain'})},
    cookie
  })
  expect(uploadResponse.errors).toBeUndefined()
  return new URL(uploadResponse.data.uploadUserAsset.url, `${PROTOCOL}://${HOST}`).pathname
}

const fetchAsset = (path: string, headers: Record<string, string>) =>
  fetch(`${PROTOCOL}://${HOST}${path}`, {headers, redirect: 'manual'})

test('an asset request with a session that signed out, by cookie or by bearer token, gets the placeholder instead of the team’s files', async () => {
  const member = await signUp()
  const teamAsset = await uploadTeamAsset(member.cookie, member.teamId)
  const sessionCredentials: Record<string, string>[] = [
    {cookie: member.cookie},
    {authorization: `Bearer ${tokenOf(member.cookie)}`}
  ]
  for (const headers of sessionCredentials) {
    expect((await fetchAsset(teamAsset, headers)).status).toBe(307)
  }

  await send(SIGN_OUT, {}, {cookie: member.cookie})

  for (const headers of sessionCredentials) {
    const signedOutResponse = await fetchAsset(teamAsset, headers)
    expect(signedOutResponse.status).toBe(200)
    expect(signedOutResponse.headers.get('content-type')).toBe('image/png')
  }
})

// a browser's image requests can still carry the old cookie while the refresh's new one is on its way
test('an asset request with a session that was just refreshed still gets the team’s files', async () => {
  const member = await signUp()
  const teamAsset = await uploadTeamAsset(member.cookie, member.teamId)
  await addTeam(member.cookie, member.orgId)

  await send(REFRESH_SESSION, {}, {cookie: member.cookie})

  expect((await fetchAsset(teamAsset, {cookie: member.cookie})).status).toBe(307)
})
