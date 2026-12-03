import sleep from 'parabol-client/utils/sleep'
import getKysely from '../postgres/getKysely'
import {HOST, PROTOCOL, persistQuery} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {JOIN_MEETING, send, setUpMentionTeam, tokenFor} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const SUBSCRIPTIONS = [
  `subscription MeetingEvents($meetingId: ID!) { meetingSubscription(meetingId: $meetingId) { fieldName } }`,
  `subscription NotificationEvents { notificationSubscription { fieldName } }`,
  `subscription OrganizationEvents { organizationSubscription { fieldName } }`,
  `subscription TaskEvents { taskSubscription { fieldName } }`,
  `subscription TeamEvents { teamSubscription { fieldName } }`
]

const ACCESS_TOKEN_REFUSED_STREAM = {
  isComplete: true,
  errors: [{message: 'Access tokens can’t open subscriptions', extensions: {code: 'FORBIDDEN'}}]
}
const WEBSOCKET_REQUIRED_STREAM = {
  isComplete: true,
  errors: [
    {
      message: 'Subscriptions are only available over a websocket',
      extensions: {code: 'BAD_USER_INPUT'}
    }
  ]
}

const STREAM_WINDOW_MS = 1500

const openEventStream = async (
  query: string,
  variables: Record<string, string>,
  bearerToken: string
) => {
  const response = await fetch(`${PROTOCOL}://${HOST}/graphql`, {
    method: 'POST',
    headers: {
      accept: 'text/event-stream',
      'content-type': 'application/json',
      authorization: `Bearer ${bearerToken}`
    },
    body: JSON.stringify({docId: await persistQuery(query), variables})
  })
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const deadline = Date.now() + STREAM_WINDOW_MS
  let streamText = ''
  let isComplete = false
  while (!isComplete) {
    const chunk = await Promise.race([reader.read(), sleep(deadline - Date.now())])
    if (!chunk) break
    isComplete = chunk.done
    streamText += decoder.decode(chunk.value)
  }
  await reader.cancel()
  const errors = streamText
    .split('\n')
    .filter((line) => line.startsWith('data: {'))
    .flatMap((line) => JSON.parse(line.slice('data: '.length)).errors ?? [])
  return {isComplete, errors}
}

const setUpMeetingMember = async () => {
  const {member, meetingId} = await setUpMentionTeam()
  await send(JOIN_MEETING, {meetingId}, {cookie: member.cookie})
  return {member, subscriptionVariables: {meetingId}}
}

test('a token limited to one team cannot open a subscription over HTTP', async () => {
  const {member, subscriptionVariables} = await setUpMeetingMember()
  const limitedToken = await createPersonalAccessToken(
    ['USERS_READ', 'COMMENTS_READ', 'MEETINGS_READ', 'TEAMS_READ'],
    {cookie: member.cookie, grantedTeamIds: [member.teamId], grantedOrgIds: []}
  )
  const streams = await Promise.all(
    SUBSCRIPTIONS.map((query) => openEventStream(query, subscriptionVariables, limitedToken))
  )
  expect(streams).toMatchObject(SUBSCRIPTIONS.map(() => ACCESS_TOKEN_REFUSED_STREAM))
})

test('an unrestricted token cannot open a subscription over HTTP either', async () => {
  const {member, subscriptionVariables} = await setUpMeetingMember()
  const unrestrictedToken = await createPersonalAccessToken(['USERS_READ'], {cookie: member.cookie})
  const streams = await Promise.all(
    SUBSCRIPTIONS.map((query) => openEventStream(query, subscriptionVariables, unrestrictedToken))
  )
  expect(streams).toMatchObject(SUBSCRIPTIONS.map(() => ACCESS_TOKEN_REFUSED_STREAM))
})

test('a bearer session is refused over HTTP for not using a websocket, not as an access token', async () => {
  const {member, subscriptionVariables} = await setUpMeetingMember()
  const sessionToken = await tokenFor(member.userId)
  const streams = await Promise.all(
    SUBSCRIPTIONS.map((query) => openEventStream(query, subscriptionVariables, sessionToken))
  )
  expect(streams).toMatchObject(SUBSCRIPTIONS.map(() => WEBSOCKET_REQUIRED_STREAM))
})
