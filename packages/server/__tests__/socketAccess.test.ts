import {HocuspocusProvider, HocuspocusProviderWebsocket} from '@hocuspocus/provider'
import sleep from 'parabol-client/utils/sleep'
import {Doc} from 'yjs'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {revokeTeamAccess} from '../utils/blacklistJWT'
import getRedis from '../utils/getRedis'
import {
  acceptTeamInvitation,
  CookieWebSocket,
  HOST,
  persistQuery,
  sendPublic,
  signUp,
  WS_PROTOCOL
} from './common'
import {send, startTeamPrompt, type TestUser, tokenFor} from './notificationFixtures'

// a removal or a sign-out reaches an open socket a second after it happens
jest.setTimeout(30_000)

afterAll(async () => {
  await Promise.all([getRedis().quit(), getKysely().destroy()])
})

const TEAM_EVENTS = `
  subscription SocketAccessTeamEvents {
    teamSubscription {
      fieldName
      UpdateTeamNamePayload {
        team {
          id
        }
      }
    }
  }
`

const ORG_EVENTS = `
  subscription SocketAccessOrgEvents {
    organizationSubscription {
      fieldName
      UpdateOrgPayload {
        organization {
          id
        }
      }
    }
  }
`

const MEETING_EVENTS = `
  subscription SocketAccessMeetingEvents($meetingId: ID!) {
    meetingSubscription(meetingId: $meetingId) {
      fieldName
    }
  }
`

const NOTIFICATION_EVENTS = `
  subscription SocketAccessNotificationEvents {
    notificationSubscription {
      fieldName
      AuthTokenPayload {
        id
      }
    }
  }
`

const VIEWER = `
  query SocketAccessViewer {
    viewer {
      id
    }
  }
`

const TEAM_ACCESS = `
  query SocketAccessTeamAccess($teamId: ID!) {
    viewer {
      archivedTasksCount(teamId: $teamId)
    }
  }
`

const INVITE_TO_TEAM = `
  mutation SocketAccessInviteToTeam($teamId: ID!, $invitees: [Email!]!) {
    inviteToTeam(teamId: $teamId, invitees: $invitees) {
      __typename
    }
  }
`

const ADD_TEAM = `
  mutation SocketAccessAddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) {
    addTeam(newTeam: $newTeam, invitees: $invitees) {
      team {
        id
      }
    }
  }
`

const ACCEPT_TEAM_INVITATION = `
  mutation SocketAccessAcceptTeamInvitation($invitationToken: ID!) {
    acceptTeamInvitation(invitationToken: $invitationToken) {
      __typename
    }
  }
`

const REMOVE_TEAM_MEMBER = `
  mutation SocketAccessRemoveTeamMember($teamId: ID!, $userId: ID!) {
    removeTeamMember(teamId: $teamId, userId: $userId) {
      __typename
    }
  }
`

const REMOVE_ORG_USERS = `
  mutation SocketAccessRemoveOrgUsers($orgId: ID!, $userIds: [ID!]!) {
    removeOrgUsers(orgId: $orgId, userIds: $userIds) {
      __typename
    }
  }
`

const RENAME_TEAM = `
  mutation SocketAccessRenameTeam($updatedTeam: UpdatedTeamInput!) {
    updateTeamName(updatedTeam: $updatedTeam) {
      __typename
    }
  }
`

const RENAME_ORG = `
  mutation SocketAccessRenameOrg($updatedOrg: UpdateOrgInput!) {
    updateOrg(updatedOrg: $updatedOrg) {
      __typename
    }
  }
`

const JOIN_MEETING = `
  mutation SocketAccessJoinMeeting($meetingId: ID!) {
    joinMeeting(meetingId: $meetingId) {
      __typename
    }
  }
`

const END_TEAM_PROMPT = `
  mutation SocketAccessEndTeamPrompt($meetingId: ID!) {
    endTeamPrompt(meetingId: $meetingId) {
      __typename
    }
  }
`

const CREATE_PAGE = `
  mutation SocketAccessCreatePage {
    createPage {
      page {
        id
      }
    }
  }
`

const REFRESH_SESSION = `
  mutation SocketAccessRefreshSession {
    refreshSession
  }
`

const SIGN_OUT = `
  mutation SocketAccessSignOut {
    signOut
  }
`

const SERVICE_RESTART = 1012
const FORBIDDEN = 4403

type ErrorJSON = {message: string; extensions?: {code?: string}}
type SocketMessage = {type: string; id?: string; payload?: unknown}
type CloseInfo = {code: number; reason: string}

const tokenOf = (cookie: string) => cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!
const ackIdOf = ({payload}: SocketMessage) => (payload as {ackId?: string} | undefined)?.ackId
const errorCodeOf = ({payload}: SocketMessage) => {
  const errors = Array.isArray(payload) ? payload : (payload as {errors?: unknown})?.errors
  return (errors as ErrorJSON[] | undefined)?.[0]?.extensions?.code
}
const dataOf = <T>(message: SocketMessage | null) =>
  (message?.payload as {data?: T} | undefined)?.data

const waitUntil = async (isDone: () => boolean, timeoutMs = 8000) => {
  const giveUpAt = Date.now() + timeoutMs
  while (!isDone()) {
    if (Date.now() > giveUpAt) return false
    await sleep(50)
  }
  return true
}

const within = <T>(promise: Promise<T>, timeoutMs = 8000) =>
  new Promise<T | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs)
    promise.then((value) => {
      clearTimeout(timer)
      resolve(value)
    })
  })

const openSockets = new Set<WebSocket>()
afterEach(() => {
  openSockets.forEach((socket) => socket.close())
  openSockets.clear()
})

const openSocket = (
  path: string,
  protocols: string | undefined,
  headers: Record<string, string>
) => {
  const socket = new CookieWebSocket(`${WS_PROTOCOL}://${HOST}${path}`, {protocols, headers})
  openSockets.add(socket)
  const openEvent = new Promise((resolve) => socket.addEventListener('open', resolve))
  const closeInfo = new Promise<CloseInfo>((resolve) => {
    socket.addEventListener('close', ({code, reason}) => resolve({code, reason}))
  })
  return {socket, openEvent, closeInfo}
}

// a GraphQL socket that opens with the session cookie, like a browser tab
const openGraphQLSocket = async (token: string) => {
  const {socket, openEvent, closeInfo} = openSocket('/', 'graphql-transport-ws', {
    cookie: `__Host-Http-authToken=${token}`
  })
  const messages: SocketMessage[] = []
  let isClosed = false
  socket.addEventListener('message', (event) => {
    messages.push(JSON.parse(String(event.data)))
  })
  closeInfo.then(() => {
    isClosed = true
  })
  await openEvent
  let lastId = 0
  const find = (predicate: (message: SocketMessage) => boolean) => messages.find(predicate) ?? null
  // the first message that matches, or null once the socket closes or time runs out
  const waitFor = async (predicate: (message: SocketMessage) => boolean) => {
    await waitUntil(() => !!find(predicate) || isClosed)
    return find(predicate)
  }
  const sendOperation = async (id: string, query: string, variables?: Record<string, unknown>) => {
    const docId = await persistQuery(query)
    socket.send(
      JSON.stringify({
        id,
        type: 'subscribe',
        payload: {query: '', docId, variables, extensions: {ackId: id}}
      })
    )
  }
  return {
    socket,
    messages,
    closeInfo,
    waitFor,
    // the server pings with a subscription's ackId each time it starts listening, so each ping after the first is a restart
    listeningCount: (subscriptionId: string) =>
      messages.filter((message) => message.type === 'ping' && ackIdOf(message) === subscriptionId)
        .length,
    // false when the server refuses the connection
    connect: async () => {
      socket.send(JSON.stringify({type: 'connection_init'}))
      return !!(await waitFor(({type}) => type === 'connection_ack'))
    },
    // the outcome is true once it listens, or else the code of the error that refused it
    subscribe: async (query: string, variables?: Record<string, unknown>) => {
      const id = `subscription${++lastId}`
      await sendOperation(id, query, variables)
      const outcome = await waitFor(
        (message) =>
          (message.type === 'ping' && ackIdOf(message) === id) ||
          (message.id === id && ['next', 'error'].includes(message.type))
      )
      return {id, outcome: outcome?.type === 'ping' ? true : outcome && errorCodeOf(outcome)}
    },
    // the answer to a query or mutation, or null if the socket closes first
    request: async (query: string, variables?: Record<string, unknown>) => {
      const id = `request${++lastId}`
      await sendOperation(id, query, variables)
      return waitFor((message) => message.id === id && ['next', 'error'].includes(message.type))
    }
  }
}
type GraphQLSocket = Awaited<ReturnType<typeof openGraphQLSocket>>

// archivedTasksCount is open only to a team in the token's tms, so it shows the teams on the socket's token
const hasTeamAccess = async (client: GraphQLSocket, teamId: string) => {
  const answer = await client.request(TEAM_ACCESS, {teamId})
  if (!answer) return null
  const viewer = dataOf<{viewer: {archivedTasksCount: number | null}}>(answer)?.viewer
  return typeof viewer?.archivedTasksCount === 'number'
}

const waitForTeamAccess = async (client: GraphQLSocket, teamId: string, isExpected: boolean) => {
  const giveUpAt = Date.now() + 8000
  while (Date.now() < giveUpAt) {
    const access = await hasTeamAccess(client, teamId)
    if (access === isExpected) return true
    if (access === null) return false
    await sleep(100)
  }
  return false
}

// each change restarts the subscription a second after it happens, so wait for a restart and then for the last one
const waitForRestarts = async (
  client: GraphQLSocket,
  subscriptionId: string,
  listeningCountBefore: number
) => {
  const hasRestarted = await waitUntil(
    () => client.listeningCount(subscriptionId) > listeningCountBefore
  )
  let listeningCount = 0
  while (client.listeningCount(subscriptionId) !== listeningCount) {
    listeningCount = client.listeningCount(subscriptionId)
    await sleep(2000)
  }
  return hasRestarted
}

const isDefined = <T>(value: T | undefined): value is T => value !== undefined

// the teams of the rename events heard, leaving out any other team event
const teamIdsHeard = (client: GraphQLSocket, subscriptionId: string, sinceIdx: number) =>
  client.messages
    .slice(sinceIdx)
    .filter(({id, type}) => id === subscriptionId && type === 'next')
    .map(
      (message) =>
        dataOf<{teamSubscription: {UpdateTeamNamePayload?: {team: {id: string} | null}}}>(message)
          ?.teamSubscription.UpdateTeamNamePayload?.team?.id
    )
    .filter(isDefined)

const orgIdsHeard = (client: GraphQLSocket, subscriptionId: string, sinceIdx: number) =>
  client.messages
    .slice(sinceIdx)
    .filter(({id, type}) => id === subscriptionId && type === 'next')
    .map(
      (message) =>
        dataOf<{
          organizationSubscription: {UpdateOrgPayload?: {organization: {id: string} | null}}
        }>(message)?.organizationSubscription.UpdateOrgPayload?.organization?.id
    )
    .filter(isDefined)

const renameTeam = (cookie: string, teamId: string) =>
  send(RENAME_TEAM, {updatedTeam: {id: teamId, name: `Team ${generateUID()}`}}, {cookie})

const renameOrg = (cookie: string, orgId: string) =>
  send(RENAME_ORG, {updatedOrg: {id: orgId, name: `Org ${generateUID()}`}}, {cookie})

// a mutation publishes its event after it responds, so another mutation's event can come a moment before it
const EVENT_ORDER_GRACE = 300

// renames the lost team and then the kept one, and returns the teams the socket heard renamed
const teamsHeardAfterRenames = async (
  client: GraphQLSocket,
  subscriptionId: string,
  lostTeam: {cookie: string; teamId: string},
  keptTeam: {cookie: string; teamId: string}
) => {
  const sinceIdx = client.messages.length
  await renameTeam(lostTeam.cookie, lostTeam.teamId)
  await renameTeam(keptTeam.cookie, keptTeam.teamId)
  await waitUntil(() => teamIdsHeard(client, subscriptionId, sinceIdx).includes(keptTeam.teamId))
  await sleep(EVENT_ORDER_GRACE)
  return teamIdsHeard(client, subscriptionId, sinceIdx).sort()
}

const orgsHeardAfterRenames = async (
  client: GraphQLSocket,
  subscriptionId: string,
  lostOrg: {cookie: string; orgId: string},
  keptOrg: {cookie: string; orgId: string}
) => {
  const sinceIdx = client.messages.length
  await renameOrg(lostOrg.cookie, lostOrg.orgId)
  await renameOrg(keptOrg.cookie, keptOrg.orgId)
  await waitUntil(() => orgIdsHeard(client, subscriptionId, sinceIdx).includes(keptOrg.orgId))
  await sleep(EVENT_ORDER_GRACE)
  return orgIdsHeard(client, subscriptionId, sinceIdx).sort()
}

const joinTeam = async (owner: TestUser, member: TestUser) => {
  await send(
    INVITE_TO_TEAM,
    {teamId: owner.teamId, invitees: [member.email]},
    {cookie: owner.cookie}
  )
  return acceptTeamInvitation(owner.teamId, member)
}

const removeFromTeam = (owner: TestUser, teamId: string, userId: string) =>
  send(REMOVE_TEAM_MEMBER, {teamId, userId}, {cookie: owner.cookie})

// someone who joined before gets a new invitation, so the one still open is the one to accept
const rejoinTeam = async (owner: TestUser, member: TestUser) => {
  await send(
    INVITE_TO_TEAM,
    {teamId: owner.teamId, invitees: [member.email]},
    {cookie: owner.cookie}
  )
  const {token} = await getKysely()
    .selectFrom('TeamInvitation')
    .select('token')
    .where('email', '=', member.email)
    .where('teamId', '=', owner.teamId)
    .where('acceptedAt', 'is', null)
    .executeTakeFirstOrThrow()
  await send(ACCEPT_TEAM_INVITATION, {invitationToken: token}, {cookie: member.cookie})
}

// returns the new team and the cookie that lists it
const addTeam = async (cookie: string, orgId: string, invitees?: string[]) => {
  const addTeamResponse = await sendPublic({
    query: ADD_TEAM,
    variables: {newTeam: {name: `Team ${generateUID()}`, orgId, isPublic: false}, invitees},
    cookie
  })
  expect(addTeamResponse.errors).toBeUndefined()
  return {
    teamId: addTeamResponse.data.addTeam.team.id as string,
    cookie: `__Host-Http-authToken=${tokenOf(addTeamResponse.cookie)}`
  }
}

const refreshSession = async (cookie: string) => {
  const refreshResponse = await sendPublic({query: REFRESH_SESSION, cookie})
  expect(refreshResponse.errors).toBeUndefined()
  return `__Host-Http-authToken=${tokenOf(refreshResponse.cookie)}`
}

const signOut = async (cookie: string) => {
  const signOutResponse = await sendPublic({query: SIGN_OUT, cookie})
  expect(signOutResponse.errors).toBeUndefined()
}

const notificationFieldName = (message: SocketMessage) =>
  message.type === 'next'
    ? dataOf<{notificationSubscription?: {fieldName: string}}>(message)?.notificationSubscription
        ?.fieldName
    : undefined

test('removing someone from a team stops the team and meeting subscriptions of their socket', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const meetingId = await startTeamPrompt(owner)
  await send(JOIN_MEETING, {meetingId}, {cookie: member.cookie})
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  const teamEvents = await client.subscribe(TEAM_EVENTS)
  const meetingEvents = await client.subscribe(MEETING_EVENTS, {meetingId})
  expect([teamEvents.outcome, meetingEvents.outcome]).toEqual([true, true])
  expect(await teamsHeardAfterRenames(client, teamEvents.id, owner, member)).toEqual(
    [owner.teamId, member.teamId].sort()
  )

  await removeFromTeam(owner, owner.teamId, member.userId)

  const meetingRefusal = await client.waitFor(
    (message) => message.id === meetingEvents.id && !!errorCodeOf(message)
  )
  expect(meetingRefusal && errorCodeOf(meetingRefusal)).toBe('FORBIDDEN')
  expect(await waitForRestarts(client, teamEvents.id, 1)).toBe(true)
  expect(await hasTeamAccess(client, owner.teamId)).toBe(false)
  expect(await teamsHeardAfterRenames(client, teamEvents.id, owner, member)).toEqual([
    member.teamId
  ])
})

test('removing someone from an organization stops the organization subscription of their socket', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  const orgEvents = await client.subscribe(ORG_EVENTS)
  expect(orgEvents.outcome).toBe(true)
  expect(await orgsHeardAfterRenames(client, orgEvents.id, owner, member)).toEqual(
    [owner.orgId, member.orgId].sort()
  )

  await send(
    REMOVE_ORG_USERS,
    {orgId: owner.orgId, userIds: [member.userId]},
    {cookie: owner.cookie}
  )

  expect(await waitForRestarts(client, orgEvents.id, 1)).toBe(true)
  expect(await orgsHeardAfterRenames(client, orgEvents.id, owner, member)).toEqual([member.orgId])
})

test('signing out closes a socket that has no notification subscription', async () => {
  const user = await signUp()
  const client = await openGraphQLSocket(tokenOf(user.cookie))
  expect(await client.connect()).toBe(true)
  expect((await client.subscribe(TEAM_EVENTS)).outcome).toBe(true)

  await signOut(user.cookie)

  expect(await within(client.closeInfo)).toEqual({code: SERVICE_RESTART, reason: 'Session changed'})
})

test('a new auth token after signing out does not sign the socket back in', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  expect((await client.subscribe(NOTIFICATION_EVENTS)).outcome).toBe(true)

  await signOut(member.cookie)
  // removing someone publishes an AuthTokenPayload to them
  await removeFromTeam(owner, owner.teamId, member.userId)
  await client.waitFor((message) => notificationFieldName(message) === 'AuthTokenPayload')

  const viewerAnswer = await client.request(VIEWER)
  expect(dataOf<{viewer: {id: string} | null}>(viewerAnswer)?.viewer ?? null).toBeNull()
  expect(await within(client.closeInfo)).toMatchObject({code: SERVICE_RESTART})
})

test('a socket that started connecting before a removal loses the team once it connects', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))

  await removeFromTeam(owner, owner.teamId, member.userId)
  // graphql-ws gives a socket 3 seconds to send connection_init
  await sleep(300)
  expect(await client.connect()).toBe(true)

  expect(await waitForTeamAccess(client, owner.teamId, false)).toBe(true)
  expect(await hasTeamAccess(client, member.teamId)).toBe(true)
})

test('a socket that started connecting before a session refresh and a sign-out closes once it connects', async () => {
  const user = await signUp()
  // the cookie now lists fewer teams than the person has, so refreshing it starts a new session
  await addTeam(user.cookie, user.orgId)
  const client = await openGraphQLSocket(tokenOf(user.cookie))

  await signOut(await refreshSession(user.cookie))
  await sleep(300)
  expect(await client.connect()).toBe(true)

  expect(await within(client.closeInfo)).toMatchObject({code: SERVICE_RESTART})
})

test('someone who loses one team stays signed in, keeps the live updates of their other teams and hears they were removed', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  expect((await client.subscribe(NOTIFICATION_EVENTS)).outcome).toBe(true)
  const teamEvents = await client.subscribe(TEAM_EVENTS)
  expect(teamEvents.outcome).toBe(true)

  await removeFromTeam(owner, owner.teamId, member.userId)

  expect(
    await client.waitFor((message) => notificationFieldName(message) === 'RemoveTeamMemberPayload')
  ).not.toBeNull()
  expect(await waitForRestarts(client, teamEvents.id, 1)).toBe(true)
  expect(await teamsHeardAfterRenames(client, teamEvents.id, owner, member)).toEqual([
    member.teamId
  ])
  const viewerOnSocket = await client.request(VIEWER)
  expect(dataOf<{viewer: {id: string}}>(viewerOnSocket)?.viewer.id).toBe(member.userId)
  const viewerOverHTTP = await sendPublic({query: VIEWER, cookie: member.cookie})
  expect(viewerOverHTTP.data.viewer.id).toBe(member.userId)
})

test('after a session refresh, open sockets keep working until a sign-out closes them, and another device reconnects signed in', async () => {
  const user = await signUp()
  await addTeam(user.cookie, user.orgId)
  const tab = await openGraphQLSocket(tokenOf(user.cookie))
  expect(await tab.connect()).toBe(true)
  const otherDeviceToken = await tokenFor(user.userId)
  const otherDevice = await openGraphQLSocket(otherDeviceToken)
  expect(await otherDevice.connect()).toBe(true)

  const refreshedCookie = await refreshSession(user.cookie)
  const viewerAfterRefresh = await tab.request(VIEWER)
  expect(dataOf<{viewer: {id: string}}>(viewerAfterRefresh)?.viewer.id).toBe(user.userId)

  await signOut(refreshedCookie)

  const [tabClose, otherDeviceClose] = await Promise.all([
    within(tab.closeInfo),
    within(otherDevice.closeInfo)
  ])
  expect(tabClose).toMatchObject({code: SERVICE_RESTART})
  expect(otherDeviceClose).toMatchObject({code: SERVICE_RESTART})
  const tabReconnect = await openGraphQLSocket(tokenOf(refreshedCookie))
  expect(await tabReconnect.connect()).toBe(false)
  expect(await within(tabReconnect.closeInfo)).toMatchObject({code: FORBIDDEN})
  const otherDeviceReconnect = await openGraphQLSocket(otherDeviceToken)
  expect(await otherDeviceReconnect.connect()).toBe(true)
  const viewerOnOtherDevice = await otherDeviceReconnect.request(VIEWER)
  expect(dataOf<{viewer: {id: string}}>(viewerOnOtherDevice)?.viewer.id).toBe(user.userId)
})

test('two removals close together leave the socket listening to the teams it still has', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const secondTeam = await addTeam(owner.cookie, owner.orgId, [member.email])
  const memberOnBothTeams = await acceptTeamInvitation(secondTeam.teamId, member)
  const client = await openGraphQLSocket(tokenOf(memberOnBothTeams.cookie))
  expect(await client.connect()).toBe(true)
  expect((await client.subscribe(NOTIFICATION_EVENTS)).outcome).toBe(true)
  const teamEvents = await client.subscribe(TEAM_EVENTS)
  expect(teamEvents.outcome).toBe(true)

  await Promise.all([
    removeFromTeam(owner, owner.teamId, member.userId),
    removeFromTeam(owner, secondTeam.teamId, member.userId)
  ])

  expect(await waitForRestarts(client, teamEvents.id, 1)).toBe(true)
  const sinceIdx = client.messages.length
  await renameTeam(secondTeam.cookie, secondTeam.teamId)
  expect(await teamsHeardAfterRenames(client, teamEvents.id, owner, member)).toEqual([
    member.teamId
  ])
  expect(teamIdsHeard(client, teamEvents.id, sinceIdx)).toEqual([member.teamId])
  expect(await hasTeamAccess(client, secondTeam.teamId)).toBe(false)
})

test('a subscription id used twice leaves a single subscription after a removal', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  const docId = await persistQuery(TEAM_EVENTS)
  const subscribeMessage = JSON.stringify({
    id: 'reusedId',
    type: 'subscribe',
    payload: {query: '', docId, extensions: {ackId: 'reusedId'}}
  })
  // completed as it starts, then started again under the same id
  client.socket.send(subscribeMessage)
  client.socket.send(JSON.stringify({id: 'reusedId', type: 'complete'}))
  client.socket.send(subscribeMessage)
  expect(await waitUntil(() => client.listeningCount('reusedId') > 0)).toBe(true)
  await sleep(500)
  const listeningCountBefore = client.listeningCount('reusedId')

  await removeFromTeam(owner, owner.teamId, member.userId)

  expect(await waitForRestarts(client, 'reusedId', listeningCountBefore)).toBe(true)
  expect(await teamsHeardAfterRenames(client, 'reusedId', owner, member)).toEqual([member.teamId])
})

test('a mutation that finishes after a removal does not bring the lost team back to the socket', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)

  const [addTeamAnswer] = await Promise.all([
    client.request(ADD_TEAM, {
      newTeam: {name: `Team ${generateUID()}`, orgId: member.orgId, isPublic: false}
    }),
    removeFromTeam(owner, owner.teamId, member.userId)
  ])
  const newTeamId = dataOf<{addTeam: {team: {id: string}}}>(addTeamAnswer)?.addTeam.team.id
  expect(newTeamId).toEqual(expect.any(String))

  expect(await waitForTeamAccess(client, owner.teamId, false)).toBe(true)
  expect(await waitForTeamAccess(client, newTeamId!, true)).toBe(true)
})

test('an auth token that still lists a lost team does not bring it back to the socket', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  expect((await client.subscribe(NOTIFICATION_EVENTS)).outcome).toBe(true)
  await removeFromTeam(owner, owner.teamId, member.userId)
  expect(await waitForTeamAccess(client, owner.teamId, false)).toBe(true)

  // the cookie still lists the lost team, and adding a team publishes the cookie's teams plus the new one
  const sinceIdx = client.messages.length
  const {teamId: newTeamId} = await addTeam(member.cookie, member.orgId)
  expect(
    await waitUntil(() =>
      client.messages
        .slice(sinceIdx)
        .some((message) => notificationFieldName(message) === 'AuthTokenPayload')
    )
  ).toBe(true)

  expect(await waitForTeamAccess(client, newTeamId, true)).toBe(true)
  expect(await waitForTeamAccess(client, owner.teamId, false)).toBe(true)
})

test('team members can still listen to an ended meeting, and someone removed from the team cannot', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const meetingId = await startTeamPrompt(owner)
  await send(JOIN_MEETING, {meetingId}, {cookie: member.cookie})
  await send(END_TEAM_PROMPT, {meetingId}, {cookie: owner.cookie})
  await removeFromTeam(owner, owner.teamId, member.userId)

  const ownerClient = await openGraphQLSocket(tokenOf(owner.cookie))
  expect(await ownerClient.connect()).toBe(true)
  expect((await ownerClient.subscribe(MEETING_EVENTS, {meetingId})).outcome).toBe(true)
  const memberClient = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await memberClient.connect()).toBe(true)
  expect((await memberClient.subscribe(MEETING_EVENTS, {meetingId})).outcome).toBe('FORBIDDEN')
})

test('signing out closes the page sockets of the session, and a page open on another device reconnects', async () => {
  const user = await signUp()
  const token = tokenOf(user.cookie)
  const createPageData = await send(CREATE_PAGE, {}, {cookie: user.cookie})
  const pageId = createPageData.createPage.page.id as string
  const cookieSocket = openSocket('/yjs', undefined, {cookie: `__Host-Http-authToken=${token}`})
  const tokenSocket = openSocket(`/yjs?token=${token}`, undefined, {})
  await Promise.all([cookieSocket.openEvent, tokenSocket.openEvent])
  const otherDeviceSocket = new HocuspocusProviderWebsocket({
    url: `${WS_PROTOCOL}://${HOST}/yjs?token=${await tokenFor(user.userId)}`
  })
  const otherDevicePage = new HocuspocusProvider({
    websocketProvider: otherDeviceSocket,
    name: pageId,
    document: new Doc()
  })
  const otherDeviceCloseCodes: number[] = []
  let otherDeviceSyncCount = 0
  otherDeviceSocket.on('close', ({event}: {event: CloseEvent}) => {
    otherDeviceCloseCodes.push(event.code)
  })
  otherDevicePage.on('synced', () => {
    otherDeviceSyncCount++
  })
  otherDevicePage.attach()
  try {
    expect(await waitUntil(() => otherDeviceSyncCount === 1)).toBe(true)

    await signOut(user.cookie)

    expect(await within(cookieSocket.closeInfo)).toMatchObject({code: SERVICE_RESTART})
    expect(await within(tokenSocket.closeInfo)).toMatchObject({code: SERVICE_RESTART})
    expect(await waitUntil(() => otherDeviceCloseCodes.includes(SERVICE_RESTART))).toBe(true)
    expect(await waitUntil(() => otherDeviceSyncCount === 2)).toBe(true)
  } finally {
    otherDevicePage.destroy()
    otherDeviceSocket.destroy()
  }
})

test('someone who rejoins a team right after leaving it gets it back on the same socket', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  expect((await client.subscribe(NOTIFICATION_EVENTS)).outcome).toBe(true)
  await removeFromTeam(owner, owner.teamId, member.userId)
  expect(await waitForTeamAccess(client, owner.teamId, false)).toBe(true)

  await rejoinTeam(owner, member)

  expect(await waitForTeamAccess(client, owner.teamId, true)).toBe(true)
  expect(await hasTeamAccess(client, member.teamId)).toBe(true)
})

test('a socket open when someone loses a team leaves it out of new subscriptions and queries before the database change commits', async () => {
  const owner = await signUp()
  const member = await joinTeam(owner, await signUp())
  const client = await openGraphQLSocket(tokenOf(member.cookie))
  expect(await client.connect()).toBe(true)
  expect(await hasTeamAccess(client, owner.teamId)).toBe(true)

  // the record a removal writes before its database change commits, which no socket hears about
  await revokeTeamAccess(owner.teamId, [member.userId])

  // subscribes first, because a query would take the team out of the token the subscription shares
  const teamEvents = await client.subscribe(TEAM_EVENTS)
  expect(teamEvents.outcome).toBe(true)
  expect(await teamsHeardAfterRenames(client, teamEvents.id, owner, member)).toEqual([
    member.teamId
  ])
  expect(await hasTeamAccess(client, owner.teamId)).toBe(false)
  expect(await hasTeamAccess(client, member.teamId)).toBe(true)
})
