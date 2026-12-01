import getKysely from '../postgres/getKysely'
import {sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  type Auth,
  impersonationTokenFor,
  LIMITED_TOKEN_ERROR,
  removeMember,
  SECRET_TEXT,
  send,
  setUpMention,
  tokenFor
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const NOTIFICATION_LOOKUP = `
  query NotificationLookup($id: ID!) {
    viewer {
      notification(id: $id) {
        __typename
        id
        type
        ... on NotifyDiscussionMentioned {
          discussion {
            thread(first: 10) {
              edges {
                node {
                  ... on Comment {
                    plaintextContent
                  }
                }
              }
            }
          }
        }
        ... on NotifyKickedOut {
          team {
            id
          }
        }
      }
    }
  }
`

const lookUp = async (id: string, auth: Auth) =>
  (await send(NOTIFICATION_LOOKUP, {id}, auth)).viewer.notification

const idOf = async (userId: string, type: 'DISCUSSION_MENTIONED' | 'KICKED_OUT') =>
  (
    await getKysely()
      .selectFrom('Notification')
      .select('id')
      .where('userId', '=', userId)
      .where('type', '=', type)
      .executeTakeFirstOrThrow()
  ).id

test("opens the viewer's own notification, thread and all", async () => {
  const {member} = await setUpMention()
  const mentionId = await idOf(member.userId, 'DISCUSSION_MENTIONED')

  const mention = await lookUp(mentionId, {bearerToken: await tokenFor(member.userId)})

  expect(mention).toMatchObject({id: mentionId, type: 'DISCUSSION_MENTIONED'})
  expect(JSON.stringify(mention)).toContain(SECRET_TEXT)
})

test("someone else's notification id is null", async () => {
  const {owner, member} = await setUpMention()
  const mentionId = await idOf(member.userId, 'DISCUSSION_MENTIONED')

  expect(await lookUp(mentionId, {cookie: owner.cookie})).toBeNull()
})

test('after removal the old mention is null and the removal notice opens', async () => {
  const {owner, member} = await setUpMention()
  const mentionId = await idOf(member.userId, 'DISCUSSION_MENTIONED')
  await removeMember(owner, member)
  const formerMemberAuth = {bearerToken: await tokenFor(member.userId)}

  const mentionResult = await sendPublic({
    query: NOTIFICATION_LOOKUP,
    variables: {id: mentionId},
    ...formerMemberAuth
  })

  expect(mentionResult.errors).toBeUndefined()
  expect(mentionResult.data.viewer.notification).toBeNull()
  expect(JSON.stringify(mentionResult)).not.toContain(SECRET_TEXT)
  const kickedOutId = await idOf(member.userId, 'KICKED_OUT')
  expect(await lookUp(kickedOutId, formerMemberAuth)).toEqual({
    __typename: 'NotifyKickedOut',
    id: kickedOutId,
    type: 'KICKED_OUT',
    team: {id: owner.teamId}
  })
})

test('an id that matches no notification is null', async () => {
  const viewer = await signUp()

  expect(await lookUp('noSuchNotification', {cookie: viewer.cookie})).toBeNull()
})

test('an id with a NUL character is null, not an error', async () => {
  const viewer = await signUp()

  const nulIdResult = await sendPublic({
    query: NOTIFICATION_LOOKUP,
    variables: {id: 'no\u0000Such'},
    cookie: viewer.cookie
  })

  expect(nulIdResult.errors).toBeUndefined()
  expect(nulIdResult.data.viewer.notification).toBeNull()
})

test("an impersonation token opens the person's notification", async () => {
  const {member} = await setUpMention()
  const mentionId = await idOf(member.userId, 'DISCUSSION_MENTIONED')

  const mention = await lookUp(mentionId, {
    bearerToken: await impersonationTokenFor(member.userId)
  })

  expect(mention).toMatchObject({id: mentionId, type: 'DISCUSSION_MENTIONED'})
})

test('a token limited to a team cannot look a notification up', async () => {
  const {member} = await setUpMention()
  const mentionId = await idOf(member.userId, 'DISCUSSION_MENTIONED')
  const limitedToken = await createPersonalAccessToken(['USERS_READ'], {
    cookie: member.cookie,
    grantedTeamIds: [member.teamId],
    grantedOrgIds: []
  })

  const limitedResult = await sendPublic({
    query: NOTIFICATION_LOOKUP,
    variables: {id: mentionId},
    bearerToken: limitedToken
  })

  expect(limitedResult.errors?.[0]).toMatchObject(LIMITED_TOKEN_ERROR)
})

const TEAMMATE_FIELD = (selection: string) => `
  query TeammateNotificationField($teamId: ID!) {
    viewer {
      team(teamId: $teamId) {
        teamMembers {
          userId
          user {
            id
            ${selection}
          }
        }
      }
    }
  }
`

test("another person's notification fields are refused", async () => {
  const {owner, member} = await setUpMention()
  const mentionId = await idOf(member.userId, 'DISCUSSION_MENTIONED')

  for (const [fieldName, selection] of [
    ['unreadNotificationCount', 'unreadNotificationCount'],
    ['notification', `notification(id: "${mentionId}") { id }`],
    ['notificationList', 'notificationList(first: 5) { edges { cursor } }']
  ] as const) {
    const fieldResult = await sendPublic({
      query: TEAMMATE_FIELD(selection),
      variables: {teamId: owner.teamId},
      cookie: owner.cookie
    })

    expect(fieldResult.errors).toHaveLength(1)
    expect(fieldResult.errors[0]).toMatchObject({
      message: 'Viewer is incorrect user',
      extensions: {code: 'FORBIDDEN'}
    })
    expect(fieldResult.errors[0].path.at(-1)).toBe(fieldName)
    expect(JSON.stringify(fieldResult.data)).not.toContain(mentionId)
  }
})
