import getKysely from '../postgres/getKysely'
import {getSocketToken, sendIntranet, sendPublic, signUp, subscribeToNotifications} from './common'
import {waitForNotificationPayload} from './notificationFixtures'

afterAll(() => getKysely().destroy())

const NOTIFICATION_SUBSCRIPTION = `
  subscription MeetingStageTimeLimitNotificationSubscription {
    notificationSubscription {
      fieldName
      MeetingStageTimeLimitPayload {
        notification {
          id
          status
          createdAt
          meetingId
        }
      }
      AddedNotification {
        addedNotification {
          id
          type
        }
        user {
          unreadNotificationCount
        }
      }
    }
  }
`

const startRetro = async (teamId: string, cookie: string) => {
  const res = await sendPublic({
    query: `
      mutation StartRetrospectiveMutation($teamId: ID!) {
        startRetrospective(teamId: $teamId) {
          meeting {
            id
          }
        }
      }
    `,
    variables: {teamId},
    cookie
  })
  return res.data.startRetrospective.meeting.id as string
}

test('the facilitator receives a meeting stage time limit notification when the timer ends', async () => {
  const {cookie, teamId} = await signUp()
  const [meetingId, {socket, waitFor}] = await Promise.all([
    startRetro(teamId, cookie),
    subscribeToNotifications(getSocketToken(cookie), NOTIFICATION_SUBSCRIPTION)
  ])

  const timer = await sendPublic({
    query: `
      mutation SetStageTimerMutation($meetingId: ID!, $scheduledEndTime: DateTime) {
        setStageTimer(meetingId: $meetingId, scheduledEndTime: $scheduledEndTime) {
          __typename
        }
      }
    `,
    variables: {meetingId, scheduledEndTime: new Date(Date.now() + 500).toJSON()},
    cookie
  })
  expect(timer.errors).toBeUndefined()

  const run = await sendIntranet({
    query: `
      mutation RunScheduledJobs($seconds: Int!) {
        runScheduledJobs(seconds: $seconds)
      }
    `,
    variables: {seconds: 1}
  })
  expect(run.errors).toBeUndefined()

  const timeLimitPayload = await waitForNotificationPayload<{notification: {id: string}}>(
    waitFor,
    'MeetingStageTimeLimitPayload'
  )
  expect(timeLimitPayload).toEqual({
    notification: {
      id: expect.any(String),
      status: 'UNREAD',
      createdAt: expect.any(String),
      meetingId
    }
  })

  const addedPayload = await waitForNotificationPayload(waitFor, 'AddedNotification')
  socket.close()
  expect(addedPayload).toEqual({
    addedNotification: {
      id: timeLimitPayload!.notification.id,
      type: 'MEETING_STAGE_TIME_LIMIT_END'
    },
    user: {unreadNotificationCount: 1}
  })
})
