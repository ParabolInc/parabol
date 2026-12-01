import getKysely from '../postgres/getKysely'
import {signUp, subscribeToNotifications} from './common'
import {send, tokenFor, waitForNotificationPayload} from './notificationFixtures'

afterAll(() => getKysely().destroy())

const NOTIFICATION_PAYLOADS = `
  subscription NotificationPayloads {
    notificationSubscription {
      fieldName
      AddedNotification { addedNotification { id type } user { id unreadNotificationCount } }
      UpdatedNotification { updatedNotification { id status } user { id unreadNotificationCount } }
    }
  }
`
const ADD_TEAM = `mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) { addTeam(newTeam: $newTeam, invitees: $invitees) { team { id } } }`

test('an invitation reaches the person live with their new unread count', async () => {
  const owner = await signUp()
  const teammate = await signUp()
  const {socket, waitFor} = await subscribeToNotifications(
    await tokenFor(teammate.userId),
    NOTIFICATION_PAYLOADS
  )

  await send(
    ADD_TEAM,
    {
      newTeam: {name: 'N4 invite', orgId: owner.orgId, isPublic: false},
      invitees: [teammate.email]
    },
    {cookie: owner.cookie}
  )

  const heardPayload = await waitForNotificationPayload(waitFor, 'AddedNotification')
  expect(heardPayload).toEqual({
    addedNotification: {id: expect.any(String), type: 'TEAM_INVITATION'},
    user: {id: teammate.userId, unreadNotificationCount: 1}
  })
  socket.close()
})
