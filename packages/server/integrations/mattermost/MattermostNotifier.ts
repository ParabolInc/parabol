import {GraphQLError} from 'graphql'
import formatTime from 'parabol-client/utils/date/formatTime'
import formatWeekday from 'parabol-client/utils/date/formatWeekday'
import makeAppURL from 'parabol-client/utils/makeAppURL'
import findStageById from 'parabol-client/utils/meetings/findStageById'
import {phaseLabelLookup} from 'parabol-client/utils/meetings/lookups'
import appOrigin from '../../appOrigin'
import getSummaryText from '../../graphql/mutations/helpers/notifications/getSummaryText'
import {getTeamHealthQuestionCount} from '../../graphql/mutations/helpers/notifications/getTeamHealthQuestionCount'
import type {NotificationIntegrationHelper} from '../../graphql/mutations/helpers/notifications/NotificationIntegrationHelper'
import chatNotificationsSent from '../../notifications/chatNotificationsSent'
import loadNotifyTargets from '../../notifications/loadNotifyTargets'
import type {ChatNotificationEvent} from '../../notifications/notificationEventWays'
import type {Team, User} from '../../postgres/types'
import type {AnyMeeting, MeetingTypeEnum} from '../../postgres/types/Meeting'
import {toEpochSeconds} from '../../utils/epochTime'
import MattermostServerManager from '../../utils/MattermostServerManager'
import {logWebhookError} from '../../utils/postWebhook'
import type {NotifyCtx} from '../platform/ServerIntegrationDefinition'
import loadMattermostPluginProvider from './loadMattermostPluginProvider'
import {
  type Field,
  makeFieldsAttachment,
  makeHackedButtonPairFields,
  makeHackedFieldButtonValue
} from './makeMattermostAttachments'

export const isMattermostWebhookDisabled =
  process.env.MATTERMOST_WEBHOOK_INTEGRATION_DISABLED === 'true'

const notifyMattermost = async (
  event: ChatNotificationEvent,
  channel: {
    webhookUrl: string | null
    serverBaseUrl: string | null
    sharedSecret: string | null
    webhookToken: string | null
    channelId: string | null
  },
  user: User,
  teamId: string,
  textOrAttachmentsArray: string | unknown[],
  notificationText?: string
) => {
  const {webhookUrl, serverBaseUrl, sharedSecret, webhookToken, channelId} = channel
  const notifyUrl = serverBaseUrl
    ? `${serverBaseUrl.replace(/\/+$/, '')}/plugins/co.parabol.action/notify/${encodeURIComponent(channelId ?? '')}`
    : webhookUrl
  if (!notifyUrl) {
    return 'success'
  }
  const manager = new MattermostServerManager(notifyUrl, {sharedSecret, bearerToken: webhookToken})
  const result = await manager.postMessage(textOrAttachmentsArray, notificationText)
  if (result instanceof Error) {
    logWebhookError(result, notifyUrl, {userId: user.id, tags: {teamId, event}})
    return {
      error: result
    }
  }
  chatNotificationsSent.inc({service: 'mattermost', event})

  return 'success'
}

const makeEndMeetingButtons = (meeting: AnyMeeting) => {
  const {id: meetingId} = meeting
  const searchParams = {
    utm_source: 'mattermost summary',
    utm_medium: 'product',
    utm_campaign: 'after-meeting'
  }
  const options = {searchParams}
  const summaryUrl = makeAppURL(appOrigin, `new-summary/${meetingId}`, options)
  const makeDiscussionButton = (meetingUrl: string) => ({
    label: 'See discussion',
    link: meetingUrl
  })
  const summaryButton = {
    label: 'Review summary',
    link: summaryUrl
  }
  switch (meeting.meetingType) {
    case 'retrospective': {
      const retroUrl = makeAppURL(appOrigin, `meet/${meetingId}/discuss/1`)
      return makeHackedButtonPairFields(makeDiscussionButton(retroUrl), summaryButton)
    }
    case 'action': {
      const checkInUrl = makeAppURL(appOrigin, `meet/${meetingId}/checkin/1`)
      return makeHackedButtonPairFields(makeDiscussionButton(checkInUrl), summaryButton)
    }
    case 'poker': {
      const pokerUrl = makeAppURL(appOrigin, `meet/${meetingId}/estimate/1`)
      const estimateButton = {
        label: 'See estimates',
        link: pokerUrl
      }
      return makeHackedButtonPairFields(estimateButton, summaryButton)
    }
    case 'teamPrompt': {
      const teamPromptUrl = makeAppURL(appOrigin, `meet/${meetingId}/responses`)
      const responseButton = {
        label: 'See responses',
        link: teamPromptUrl
      }
      return makeHackedButtonPairFields(responseButton, summaryButton)
    }
    case 'teamHealth': {
      const resultsUrl = makeAppURL(appOrigin, `meet/${meetingId}/result/1`)
      const resultsButton = {
        label: 'See results',
        link: resultsUrl
      }
      return makeHackedButtonPairFields(resultsButton, summaryButton)
    }
    default:
      throw new GraphQLError('Invalid meeting type', {extensions: {code: 'INTERNAL_SERVER_ERROR'}})
  }
}

type MattermostNotificationAuth = {
  userId: string
  teamId: string
  webhookUrl: string | null
  serverBaseUrl: string | null
  sharedSecret: string | null
  webhookToken: string | null
  channelId: string | null
}

const makeTeamPromptStartMeetingNotification = (
  team: Team,
  meeting: AnyMeeting,
  meetingUrl: string
) => {
  return [
    makeFieldsAttachment(
      [
        {
          short: true,
          title: 'Team',
          value: team.name
        },
        {
          short: false,
          value: makeHackedFieldButtonValue({
            label: 'Submit Response',
            link: meetingUrl
          })
        }
      ],
      {
        fallback: `Standup started, submit response: ${meetingUrl}`,
        title: `${meeting.name} is open 💬 `,
        title_link: meetingUrl
      }
    )
  ]
}

const makeGenericStartMeetingNotification = (
  team: Team,
  meeting: AnyMeeting,
  meetingUrl: string
) => {
  return [
    makeFieldsAttachment(
      [
        {
          short: true,
          title: 'Team',
          value: team.name
        },
        {
          short: true,
          title: 'Meeting',
          value: meeting.name
        },
        {
          short: false,
          value: makeHackedFieldButtonValue({
            label: 'Join meeting',
            link: meetingUrl
          })
        }
      ],
      {
        fallback: `Meeting started, join: ${meetingUrl}`,
        title: 'Meeting started 👋',
        title_link: meetingUrl
      }
    )
  ]
}

// Mattermost has no per-reader date token, so the close time is rendered in the server's zone
const formatCloseTime = (date: Date) => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Eastern Time'
  return `${formatWeekday(date)} at ${formatTime(date)} (${zone})`
}

const makeTeamHealthRespondField = (meetingUrl: string): Field => ({
  short: false,
  value: makeHackedFieldButtonValue({
    label: 'Share your responses',
    link: meetingUrl
  })
})

const makeTeamHealthStartMeetingNotification = (
  team: Team,
  meeting: AnyMeeting,
  meetingUrl: string
) => {
  const {scheduledEndTime} = meeting
  const questionCount = getTeamHealthQuestionCount(meeting)
  const fields: Field[] = [
    {
      short: true,
      title: 'Team',
      value: team.name
    },
    {
      short: true,
      title: 'Questions',
      value: `${questionCount} · about 2 minutes · anonymous`
    }
  ]
  if (scheduledEndTime) {
    fields.push({
      short: false,
      title: 'Open until',
      value: `${formatCloseTime(scheduledEndTime)} · results reveal at close`
    })
  }
  fields.push(makeTeamHealthRespondField(meetingUrl))
  return [
    makeFieldsAttachment(fields, {
      fallback: `${meeting.name} is open, share your responses: ${meetingUrl}`,
      title: `${meeting.name} is open 💓`,
      title_link: meetingUrl
    })
  ]
}

const makeStartMeetingNotificationLookup: Record<
  MeetingTypeEnum,
  (team: Team, meeting: AnyMeeting, meetingUrl: string) => ReturnType<typeof makeFieldsAttachment>[]
> = {
  teamPrompt: makeTeamPromptStartMeetingNotification,
  action: makeGenericStartMeetingNotification,
  retrospective: makeGenericStartMeetingNotification,
  poker: makeGenericStartMeetingNotification,
  teamHealth: makeTeamHealthStartMeetingNotification
}

const MattermostNotificationHelper: NotificationIntegrationHelper<MattermostNotificationAuth> = (
  notificationChannel
) => ({
  async startMeeting(meeting, team, user) {
    const searchParams = {
      utm_source: 'mattermost meeting start',
      utm_medium: 'product',
      utm_campaign: 'invitations'
    }
    const options = {searchParams}
    const meetingUrl = makeAppURL(appOrigin, `meet/${meeting.id}`, options)
    const notification = makeStartMeetingNotificationLookup[meeting.meetingType]!(
      team,
      meeting,
      meetingUrl
    )

    return notifyMattermost('meetingStart', notificationChannel, user, team.id, notification)
  },

  async endMeeting(meeting, team, user) {
    const {summary} = meeting

    const summaryText = await getSummaryText(meeting)
    const meetingUrl = makeAppURL(appOrigin, `meet/${meeting.id}`)
    const fields: Field[] = [
      {
        short: true,
        title: 'Team',
        value: team.name
      },
      {
        short: true,
        title: 'Meeting',
        value: meeting.name
      },
      {
        short: false,
        title: 'Stats',
        value: summaryText
      }
    ]
    if (summary) {
      fields.push({
        short: false,
        title: 'AI Summary 🤖',
        value: summary
      })
    }
    fields.push(...makeEndMeetingButtons(meeting))
    const attachments = [
      makeFieldsAttachment(fields, {
        fallback: `Meeting completed, join: ${meetingUrl}`,
        title: 'Meeting completed 🎉',
        title_link: meetingUrl
      })
    ]
    return notifyMattermost('meetingEnd', notificationChannel, user, team.id, attachments)
  },

  async startTimeLimit(scheduledEndTime, meeting, team, user) {
    const {name: meetingName, phases, facilitatorStageId} = meeting

    const {name: teamName} = team
    const stageRes = findStageById(phases, facilitatorStageId)
    const {stage} = stageRes!
    const meetingUrl = makeAppURL(appOrigin, `meet/${meeting.id}`)
    const {phaseType} = stage
    const phaseLabel = phaseLabelLookup[phaseType as keyof typeof phaseLabelLookup]

    const fallbackDate = formatWeekday(scheduledEndTime)
    const fallbackTime = formatTime(scheduledEndTime)
    const fallbackZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Eastern Time'
    const fallback = `${fallbackDate} at ${fallbackTime} (${fallbackZone})`
    const constraint = `You have until *<!date^${toEpochSeconds(
      scheduledEndTime
    )}^{date_short_pretty} at {time}|${fallback}>* to complete it.`

    const attachments = [
      makeFieldsAttachment(
        [
          {
            short: true,
            title: 'Team',
            value: teamName
          },
          {
            short: true,
            title: 'Meeting',
            value: meetingName
          },
          {
            short: false,
            value: constraint
          },
          {
            short: false,
            value: makeHackedFieldButtonValue({
              label: 'Open meeting',
              link: meetingUrl
            })
          }
        ],
        {
          fallback: `The ${phaseLabel} Phase has begun, see: ${meetingUrl}`,
          title: `The ${phaseLabel} Phase has begun ⏳`,
          title_link: meetingUrl
        }
      )
    ]

    return notifyMattermost(
      'MEETING_STAGE_TIME_LIMIT_START',
      notificationChannel,
      user,
      team.id,
      attachments
    )
  },
  async endTimeLimit(meeting, team, user) {
    const {name: meetingName} = meeting
    const {name: teamName} = team
    const meetingUrl = makeAppURL(appOrigin, `meet/${meeting.id}`)

    const attachments = [
      makeFieldsAttachment(
        [
          {
            short: true,
            title: 'Team',
            value: teamName
          },
          {
            short: true,
            title: 'Meeting',
            value: meetingName
          },
          {
            short: false,
            value: makeHackedFieldButtonValue({
              label: 'Open meeting',
              link: meetingUrl
            })
          }
        ],
        {
          fallback: `Time’s up! Advance your meeting to the next phase: ${meetingUrl}`,
          title: `Time’s up! Advance your meeting to the next phase ⏰`,
          title_link: meetingUrl
        }
      )
    ]

    return notifyMattermost(
      'MEETING_STAGE_TIME_LIMIT_END',
      notificationChannel,
      user,
      team.id,
      attachments
    )
  },
  async teamHealthResponseReminder(meeting, team, user, progress) {
    const {scheduledEndTime} = meeting
    if (!scheduledEndTime) return 'success'
    const {respondentCount, eligibleCount, stragglerNames} = progress
    const meetingUrl = makeAppURL(appOrigin, `meet/${meeting.id}/respond`, {
      searchParams: {
        utm_source: 'mattermost team health reminder',
        utm_medium: 'product',
        utm_campaign: 'notifications'
      }
    })
    const closeTime = formatCloseTime(scheduledEndTime)
    const attachments = [
      makeFieldsAttachment(
        [
          {
            short: true,
            title: 'Team',
            value: team.name
          },
          {
            short: true,
            title: 'Responses',
            value: `${respondentCount} of ${eligibleCount} teammates`
          },
          ...(stragglerNames.length > 0
            ? [{short: false, title: 'Still waiting on', value: stragglerNames.join(', ')}]
            : []),
          makeTeamHealthRespondField(meetingUrl)
        ],
        {
          fallback: `${meeting.name} closes ${closeTime}, share your responses: ${meetingUrl}`,
          title: `${meeting.name} closes ${closeTime} ⏳`,
          title_link: meetingUrl
        }
      )
    ]
    return notifyMattermost(
      'TEAM_HEALTH_RESPONSE_DUE',
      notificationChannel,
      user,
      team.id,
      attachments
    )
  },
  async integrationUpdated(user) {
    const message = `Integration webhook configuration updated`
    const {teamId} = notificationChannel

    const attachments = [
      makeFieldsAttachment(
        [
          {
            short: false,
            value: message
          }
        ],
        {
          fallback: message
        }
      )
    ]
    return notifyMattermost('meetingEnd', notificationChannel, user, teamId, attachments)
  },
  async standupResponseSubmitted() {
    // Not implemented
    return 'success'
  }
})

const loadPluginNotifiers = async ({dataLoader, teamId, userId, event}: NotifyCtx) => {
  const mattermostProvider = await loadMattermostPluginProvider(dataLoader, teamId)
  if (!mattermostProvider) return []
  const {id: providerId, scope, serverBaseUrl, sharedSecret} = mattermostProvider
  const settings = await dataLoader
    .get('teamNotificationSettingsByProviderIdAndTeamId')
    .load({providerId, teamId})
  return settings
    .filter(
      (setting) =>
        setting.channelId &&
        setting.events.includes(event) &&
        (sharedSecret || setting.webhookToken) &&
        (scope === 'global' || setting.serverBaseUrl === serverBaseUrl)
    )
    .map(({channelId, webhookToken}) =>
      MattermostNotificationHelper({
        userId,
        teamId,
        serverBaseUrl,
        sharedSecret,
        webhookToken,
        webhookUrl: null,
        channelId
      })
    )
}

const loadWebhookNotifiers = async (ctx: NotifyCtx) => {
  if (isMattermostWebhookDisabled) return []
  const {teamId, userId} = ctx
  const targets = await loadNotifyTargets(ctx, 'mattermost')
  return targets.map(({provider}) =>
    MattermostNotificationHelper({
      webhookUrl: provider.webhookUrl,
      serverBaseUrl: null,
      sharedSecret: null,
      webhookToken: null,
      teamId,
      userId,
      channelId: null
    })
  )
}

/** The channels the Mattermost plugin linked to the team, then each webhook a member turned on for it */
export const loadMattermostNotifiers = async (ctx: NotifyCtx) => {
  const [pluginNotifiers, webhookNotifiers] = await Promise.all([
    loadPluginNotifiers(ctx),
    loadWebhookNotifiers(ctx)
  ])
  return [...pluginNotifiers, ...webhookNotifiers]
}
