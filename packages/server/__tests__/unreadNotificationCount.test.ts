import getKysely from '../postgres/getKysely'
import {sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  type Auth,
  impersonationTokenFor,
  insertMentionCopy,
  insertNotifications,
  LIMITED_TOKEN_ERROR,
  removeFromEveryTeam,
  removeMember,
  send,
  setUpMention,
  tokenFor
} from './notificationFixtures'

afterAll(async () => {
  await getKysely().destroy()
})

const UNREAD_NOTIFICATION_COUNT = `
  query UnreadNotificationCount {
    viewer {
      unreadNotificationCount
    }
  }
`

const countFor = async (auth: Auth) =>
  (await send(UNREAD_NOTIFICATION_COUNT, {}, auth)).viewer.unreadNotificationCount as number

test("counts the viewer's unread notifications and nobody else's", async () => {
  const viewer = await signUp()
  const other = await signUp()
  expect(await countFor({cookie: viewer.cookie})).toBe(0)
  const archivedRow = {
    type: 'TEAM_ARCHIVED',
    teamId: viewer.teamId,
    archivorUserId: other.userId
  } as const
  await insertNotifications(viewer.userId, [
    {...archivedRow, status: 'UNREAD'},
    {...archivedRow, status: 'UNREAD'},
    {...archivedRow, status: 'READ'},
    {...archivedRow, status: 'CLICKED'}
  ])
  await insertNotifications(other.userId, [{...archivedRow, status: 'UNREAD'}])

  expect(await countFor({cookie: viewer.cookie})).toBe(2)
})

test('a removed member stops counting the mention they can no longer open', async () => {
  const {owner, member} = await setUpMention()
  expect(await countFor({bearerToken: await tokenFor(member.userId)})).toBe(1)

  await removeMember(owner, member)

  const formerMemberAuth = {bearerToken: await tokenFor(member.userId)}
  expect(await countFor(formerMemberAuth)).toBe(1)
  await getKysely()
    .updateTable('Notification')
    .set({status: 'READ'})
    .where('userId', '=', member.userId)
    .where('type', '=', 'KICKED_OUT')
    .execute()
  expect(await countFor(formerMemberAuth)).toBe(0)
  const mentionRow = await getKysely()
    .selectFrom('Notification')
    .select('status')
    .where('userId', '=', member.userId)
    .where('type', '=', 'DISCUSSION_MENTIONED')
    .executeTakeFirstOrThrow()
  expect(mentionRow.status).toBe('UNREAD')
})

test('someone mentioned from outside the team counts nothing', async () => {
  const {member, outsider, meetingId} = await setUpMention()
  await insertMentionCopy(meetingId, member.userId, outsider.userId)

  expect(await countFor({cookie: outsider.cookie})).toBe(0)
})

test('a viewer on no team still counts their removal notice', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  await removeFromEveryTeam(member.userId)

  expect(await countFor({bearerToken: await tokenFor(member.userId)})).toBe(1)
})

test('an unrestricted token and an impersonation token read the same count; a limited token is refused', async () => {
  const {member} = await setUpMention()
  expect(await countFor({bearerToken: await tokenFor(member.userId)})).toBe(1)

  const unrestrictedToken = await createPersonalAccessToken(['USERS_READ'], {
    cookie: member.cookie
  })
  expect(await countFor({bearerToken: unrestrictedToken})).toBe(1)
  expect(await countFor({bearerToken: await impersonationTokenFor(member.userId)})).toBe(1)

  const limitedToken = await createPersonalAccessToken(['USERS_READ'], {
    cookie: member.cookie,
    grantedTeamIds: [member.teamId],
    grantedOrgIds: []
  })
  const limitedResult = await sendPublic({
    query: UNREAD_NOTIFICATION_COUNT,
    bearerToken: limitedToken
  })
  expect(limitedResult.errors?.[0]).toMatchObject(LIMITED_TOKEN_ERROR)
})
