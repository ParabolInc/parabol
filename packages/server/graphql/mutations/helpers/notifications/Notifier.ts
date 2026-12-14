import type {NotifyCapability} from '../../../../integrations/platform/ServerIntegrationDefinition'
import type {
  ResponseMentionedNotification,
  ResponseRepliedNotification,
  TeamHealthResponseDueNotification
} from '../../../../postgres/types/Notification'
import logError from '../../../../utils/logError'
import type {DataLoaderWorker} from '../../../graphql'
import type {
  NotificationIntegration,
  NotifyResponse,
  TeamHealthProgress
} from './NotificationIntegrationHelper'

/** What a direct message is written from. It need not be saved: a user can turn a notification off in the app and keep the message */
export type DirectMessageNotification =
  | Pick<ResponseMentionedNotification, 'type' | 'meetingId' | 'responseId'>
  | Pick<ResponseRepliedNotification, 'type' | 'meetingId' | 'authorId' | 'commentId'>
  | Pick<TeamHealthResponseDueNotification, 'type' | 'meetingId'>

export type Notifier = {
  startMeeting(dataLoader: DataLoaderWorker, meetingId: string, teamId: string): Promise<void>
  updateMeeting?(dataLoader: DataLoaderWorker, meetingId: string, teamId: string): Promise<void>
  endMeeting(dataLoader: DataLoaderWorker, meetingId: string, teamId: string): Promise<void>
  startTimeLimit(
    dataLoader: DataLoaderWorker,
    scheduledEndTime: Date,
    meetingId: string,
    teamId: string
  ): Promise<void>
  endTimeLimit(dataLoader: DataLoaderWorker, meetingId: string, teamId: string): Promise<void>
  teamHealthResponseReminder(
    dataLoader: DataLoaderWorker,
    meetingId: string,
    teamId: string,
    progress: TeamHealthProgress
  ): Promise<void>
  integrationUpdated(dataLoader: DataLoaderWorker, teamId: string, userId: string): Promise<void>
  sendNotificationToUser?(
    dataLoader: DataLoaderWorker,
    notification: DirectMessageNotification,
    userId: string
  ): Promise<void>
  standupResponseSubmitted(
    dataLoader: DataLoaderWorker,
    meetingId: string,
    teamId: string,
    userId: string
  ): Promise<void>
}

async function loadMeetingTeam(dataLoader: DataLoaderWorker, meetingId: string, teamId: string) {
  const [team, meeting] = await Promise.all([
    dataLoader.get('teams').load(teamId),
    dataLoader.get('newMeetings').load(meetingId)
  ])
  const user = await dataLoader.get('users').load(meeting?.facilitatorUserId || '')
  return {
    meeting,
    team,
    user
  }
}

const fireAndForget = (
  notifiers: NotificationIntegration[],
  call: (notifier: NotificationIntegration) => Promise<NotifyResponse> | undefined
) => {
  notifiers.forEach((notifier) => {
    call(notifier)?.catch((e) => {
      logError(e)
    })
  })
}

export const createNotifier = (loadNotifiers: NotifyCapability['loadNotifiers']): Notifier => ({
  async startMeeting(dataLoader: DataLoaderWorker, meetingId: string, teamId: string) {
    const {meeting, team, user} = await loadMeetingTeam(dataLoader, meetingId, teamId)
    if (!meeting || !team || !user) return
    const notifiers = await loadNotifiers({
      dataLoader,
      teamId: team.id,
      userId: meeting.facilitatorUserId!,
      event: 'meetingStart'
    })
    fireAndForget(notifiers, (notifier) => notifier.startMeeting(meeting, team, user))
  },

  async updateMeeting(dataLoader: DataLoaderWorker, meetingId: string, teamId: string) {
    const {meeting, team, user} = await loadMeetingTeam(dataLoader, meetingId, teamId)
    if (!meeting || !team || !user) return
    const notifiers = await loadNotifiers({
      dataLoader,
      teamId: team.id,
      userId: meeting.facilitatorUserId!,
      event: 'meetingStart'
    })
    fireAndForget(notifiers, (notifier) => notifier.updateMeeting?.(meeting, team, user))
  },

  async endMeeting(dataLoader: DataLoaderWorker, meetingId: string, teamId: string) {
    const {meeting, team, user} = await loadMeetingTeam(dataLoader, meetingId, teamId)
    if (!meeting || !team || !user) return
    const meetingResponses = await dataLoader
      .get('teamPromptMemberResponsesByMeetingId')
      .load(meetingId)
    const standupResponses = await Promise.all(
      meetingResponses.map(async (response) => {
        const user = await dataLoader.get('users').loadNonNull(response.userId)
        return {
          user,
          response
        }
      })
    )
    const notifiers = await loadNotifiers({
      dataLoader,
      teamId: team.id,
      userId: meeting.facilitatorUserId!,
      event: 'meetingEnd'
    })
    fireAndForget(notifiers, (notifier) =>
      notifier.endMeeting(meeting, team, user, standupResponses)
    )
  },

  async startTimeLimit(
    dataLoader: DataLoaderWorker,
    scheduledEndTime: Date,
    meetingId: string,
    teamId: string
  ) {
    const {meeting, team, user} = await loadMeetingTeam(dataLoader, meetingId, teamId)
    if (!meeting || !team || !user) return
    const notifiers = await loadNotifiers({
      dataLoader,
      teamId: team.id,
      userId: meeting.facilitatorUserId!,
      event: 'MEETING_STAGE_TIME_LIMIT_START'
    })
    fireAndForget(notifiers, (notifier) =>
      notifier.startTimeLimit(scheduledEndTime, meeting, team, user)
    )
  },

  async endTimeLimit(dataLoader: DataLoaderWorker, meetingId: string, teamId: string) {
    const {meeting, team, user} = await loadMeetingTeam(dataLoader, meetingId, teamId)
    if (!meeting || !team || !user) return
    const notifiers = await loadNotifiers({
      dataLoader,
      teamId: team.id,
      userId: meeting.facilitatorUserId!,
      event: 'MEETING_STAGE_TIME_LIMIT_END'
    })
    fireAndForget(notifiers, (notifier) => notifier.endTimeLimit(meeting, team, user))
  },

  async teamHealthResponseReminder(
    dataLoader: DataLoaderWorker,
    meetingId: string,
    teamId: string,
    progress: TeamHealthProgress
  ) {
    const {meeting, team, user} = await loadMeetingTeam(dataLoader, meetingId, teamId)
    if (!meeting || !team || !user) return
    const notifiers = await loadNotifiers({
      dataLoader,
      teamId: team.id,
      userId: meeting.facilitatorUserId!,
      event: 'TEAM_HEALTH_RESPONSE_DUE'
    })
    fireAndForget(notifiers, (notifier) =>
      notifier.teamHealthResponseReminder(meeting, team, user, progress)
    )
  },

  async integrationUpdated(dataLoader: DataLoaderWorker, teamId: string, userId: string) {
    const notifiers = await loadNotifiers({dataLoader, teamId, userId, event: 'meetingEnd'})
    const user = await dataLoader.get('users').load(userId)
    if (!user) return
    fireAndForget(notifiers, (notifier) => notifier.integrationUpdated(user))
  },

  async standupResponseSubmitted(
    dataLoader: DataLoaderWorker,
    meetingId: string,
    teamId: string,
    userId: string
  ) {
    const [{meeting, team}, user, responses] = await Promise.all([
      loadMeetingTeam(dataLoader, meetingId, teamId),
      dataLoader.get('users').load(userId),
      dataLoader.get('teamPromptResponsesByMeetingId').load(meetingId)
    ])
    const response = responses.find(({userId: responseUserId}) => responseUserId === userId)
    if (!meeting || !team || !response || !user) return
    const notifiers = await loadNotifiers({
      dataLoader,
      teamId: team.id,
      userId: meeting.facilitatorUserId!,
      event: 'STANDUP_RESPONSE_SUBMITTED'
    })
    fireAndForget(notifiers, (notifier) =>
      notifier.standupResponseSubmitted(meeting, team, user, response)
    )
  }
})
