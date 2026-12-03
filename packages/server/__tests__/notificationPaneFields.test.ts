import AuthToken from '../database/types/AuthToken'
import getKysely from '../postgres/getKysely'
import resolveSupportRule from '../support/__tests__/resolveSupportRule'
import {signUp} from './common'
import {
  ARCHIVE_TEAM,
  type Auth,
  insertNotifications,
  joinNewTeam,
  notificationIdOf,
  send,
  startTeamPrompt,
  tokenFor
} from './notificationFixtures'

afterAll(() => getKysely().destroy())

const PANE_FIELDS = `
  query NotificationPaneFields($id: ID!) {
    viewer {
      notification(id: $id) {
        id
        ... on NotifyPaymentRejected { brand last4 }
        ... on NotifyKickedOut { organization { id name } }
        ... on NotifyTeamArchived { completedMeetingsCount team { id isArchived } }
      }
    }
  }
`
const REMOVE_ORG_USERS = `mutation RemoveOrgUsers($orgId: ID!, $userIds: [ID!]!) { removeOrgUsers(orgId: $orgId, userIds: $userIds) { __typename } }`

const RECIPIENT_ONLY_FIELDS: [typeName: string, fieldName: string][] = [
  ['NotifyPaymentRejected', 'brand'],
  ['NotifyPaymentRejected', 'last4'],
  ['NotifyKickedOut', 'organization'],
  ['NotifyTeamArchived', 'completedMeetingsCount']
]

const paneFieldsOf = async (id: string, auth: Auth) =>
  (await send(PANE_FIELDS, {id}, auth)).viewer.notification

const endMeeting = (meetingId: string) =>
  getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: new Date()})
    .where('id', '=', meetingId)
    .execute()

test('a payment rejection names the card the way the billing page does', async () => {
  const viewer = await signUp()
  const [zeroLedCardId, fullCardId] = await insertNotifications(viewer.userId, [
    {type: 'PAYMENT_REJECTED', orgId: viewer.orgId, brand: 'mastercard', last4: 42},
    {type: 'PAYMENT_REJECTED', orgId: viewer.orgId, brand: 'Visa', last4: 4242}
  ])

  expect(await paneFieldsOf(zeroLedCardId!, {cookie: viewer.cookie})).toEqual({
    id: zeroLedCardId,
    brand: 'Mastercard',
    last4: '0042'
  })
  expect(await paneFieldsOf(fullCardId!, {cookie: viewer.cookie})).toEqual({
    id: fullCardId,
    brand: 'Visa',
    last4: '4242'
  })
})

test('a removal notice still names the organization after the person leaves it', async () => {
  const owner = await signUp()
  const {teammate} = await joinNewTeam(owner, await signUp())
  await send(
    REMOVE_ORG_USERS,
    {orgId: owner.orgId, userIds: [teammate.userId]},
    {cookie: owner.cookie}
  )
  const {name: orgName} = await getKysely()
    .selectFrom('Organization')
    .select('name')
    .where('id', '=', owner.orgId)
    .executeTakeFirstOrThrow()
  const kickedOutId = await notificationIdOf(teammate.userId, 'KICKED_OUT')
  const formerMemberAuth = {bearerToken: await tokenFor(teammate.userId)}

  expect((await paneFieldsOf(kickedOutId, formerMemberAuth)).organization).toEqual({
    id: owner.orgId,
    name: orgName
  })
})

test("an archived team's notice counts only that team's ended activities", async () => {
  const owner = await signUp()
  const {teamId, teammate} = await joinNewTeam(owner, await signUp())
  const openMeetingId = await startTeamPrompt({...teammate, teamId})
  const otherTeamMeetingId = await startTeamPrompt(owner)
  await endMeeting(otherTeamMeetingId)
  await send(ARCHIVE_TEAM, {teamId}, {cookie: owner.cookie})
  const archivedId = await notificationIdOf(teammate.userId, 'TEAM_ARCHIVED')

  const beforeEndPaneFields = await paneFieldsOf(archivedId, {cookie: teammate.cookie})
  await endMeeting(openMeetingId)
  const afterEndPaneFields = await paneFieldsOf(archivedId, {cookie: teammate.cookie})

  expect(beforeEndPaneFields).toEqual({
    id: archivedId,
    completedMeetingsCount: 0,
    team: {id: teamId, isArchived: true}
  })
  expect(afterEndPaneFields.completedMeetingsCount).toBe(1)
})

test.each(RECIPIENT_ONLY_FIELDS)(
  "%s.%s answers only the notification's recipient",
  async (typeName, fieldName) => {
    const source = {userId: 'paneRecipient'}

    expect(
      await resolveSupportRule(typeName, fieldName, {
        authToken: new AuthToken({sub: 'paneRecipient', tms: []}),
        source
      })
    ).toBe(true)
    expect(
      await resolveSupportRule(typeName, fieldName, {
        authToken: new AuthToken({sub: 'someoneElse', tms: []}),
        source
      })
    ).toMatchObject({message: 'Viewer is incorrect user', extensions: {code: 'FORBIDDEN'}})
  }
)
