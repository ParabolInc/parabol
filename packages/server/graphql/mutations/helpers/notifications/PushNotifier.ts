import {getNewDataLoader} from '../../../../dataloader/getNewDataLoader'
import getVapidKeys from '../../../../notifications/getVapidKeys'
import type {NotificationEvent} from '../../../../notifications/notificationEventWays'
import sendPushNotifications, {
  type PushMessage
} from '../../../../notifications/sendPushNotifications'
import type {AnyMeeting} from '../../../../postgres/types/Meeting'
import logError from '../../../../utils/logError'
import type {Notifier} from './Notifier'

interface TeamPush {
  meetingId: string
  teamId: string
  event: NotificationEvent
  /** Whoever set the event off, when that is known: they have no use for hearing about it */
  getSkippedUserId?: (meeting: AnyMeeting) => string | null | undefined
  getMessage: (meeting: AnyMeeting) => PushMessage | Promise<PushMessage>
}

// Its own loader and no await by the caller: a push must never hold up or fail what set it off
const pushToTeam = async ({meetingId, teamId, event, getSkippedUserId, getMessage}: TeamPush) => {
  if (!getVapidKeys()) return
  const dataLoader = getNewDataLoader('PushNotifier')
  try {
    const [meeting, teamMembers] = await Promise.all([
      dataLoader.get('newMeetings').load(meetingId),
      dataLoader.get('teamMembersByTeamId').load(teamId)
    ])
    if (!meeting) return
    const skippedUserId = getSkippedUserId?.(meeting)
    const memberUserIds = teamMembers
      .map(({userId}) => userId)
      .filter((userId) => userId !== skippedUserId)
    const memberWays = await Promise.all(
      memberUserIds.map((userId) =>
        dataLoader.get('notificationWays').load({userId, teamId, event})
      )
    )
    const recipientUserIds = memberUserIds.filter((_, idx) => memberWays[idx]!.includes('push'))
    if (recipientUserIds.length === 0) return
    await sendPushNotifications(recipientUserIds, await getMessage(meeting))
  } catch (e) {
    logError(e instanceof Error ? e : new Error(String(e)), {tags: {meetingId, teamId}})
  } finally {
    dataLoader.dispose()
  }
}

export const PushNotifier: Notifier = {
  async startMeeting(_dataLoader, meetingId, teamId) {
    pushToTeam({
      meetingId,
      teamId,
      event: 'meetingStart',
      // a recurring meeting starts by itself, so its facilitator wants to hear too
      getSkippedUserId: ({meetingSeriesId, facilitatorUserId}) =>
        meetingSeriesId ? null : facilitatorUserId,
      getMessage: ({name}) => ({
        title: `${name} started`,
        url: `/meet/${meetingId}`,
        tag: `meeting:${meetingId}`
      })
    })
  },
  async endMeeting(_dataLoader, meetingId, teamId) {
    pushToTeam({
      meetingId,
      teamId,
      event: 'meetingEnd',
      getMessage: ({name}) => ({
        title: `${name} ended`,
        url: `/new-summary/${meetingId}`,
        tag: `meeting:${meetingId}`
      })
    })
  },
  async startTimeLimit(_dataLoader, _scheduledEndTime, meetingId, teamId) {
    pushToTeam({
      meetingId,
      teamId,
      event: 'MEETING_STAGE_TIME_LIMIT_START',
      getSkippedUserId: ({facilitatorUserId}) => facilitatorUserId,
      getMessage: ({name}) => ({
        title: 'A timer started',
        body: name,
        url: `/meet/${meetingId}`,
        tag: `timer:${meetingId}`
      })
    })
  },
  // these two reach each person through their in-app notification, which is pushed where it is made
  async endTimeLimit() {},
  async teamHealthResponseReminder() {},
  async integrationUpdated() {},
  async standupResponseSubmitted(_dataLoader, meetingId, teamId, userId) {
    pushToTeam({
      meetingId,
      teamId,
      event: 'STANDUP_RESPONSE_SUBMITTED',
      getSkippedUserId: () => userId,
      getMessage: ({name}) => ({
        title: 'A standup response was posted',
        body: name,
        url: `/meet/${meetingId}/responses`,
        tag: `standup:${meetingId}`
      })
    })
  }
}
