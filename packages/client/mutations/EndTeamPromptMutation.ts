import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {RecordProxy} from 'relay-runtime'
import type {EndTeamPromptMutation_team$data} from '~/__generated__/EndTeamPromptMutation_team.graphql'
import onMeetingRoute from '~/utils/onMeetingRoute'
import type {EndTeamPromptMutation as TEndTeamPromptMutation} from '../__generated__/EndTeamPromptMutation.graphql'
import type {
  NavigateMaybeLocalHandler,
  OnNextHandler,
  OnNextNavigateContext,
  SharedUpdater,
  StandardMutation
} from '../types/relayMutations'
import {GQLID} from '../utils/GQLID'
import safeRemoveNodeFromArray from '../utils/relay/safeRemoveNodeFromArray'
import handleAddTimelineEvent from './handlers/handleAddTimelineEvent'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment EndTeamPromptMutation_team on EndTeamPromptPayload {
    meeting {
      id
      endedAt
      autoEndsAt
      summaryPageId
      ...TeamPromptMeetingStatus_meeting
      ...TeamPromptMeeting_meeting
    }
    team {
      id
      agendaItems {
        id
      }
    }
    timelineEvent {
      teamId
      ...TimelineEventTeamPromptComplete_timelineEvent @relay(mask: false) @alias
      ...HistoryMeetingRow_timelineEvent @relay(mask: false)
    }
  }
`

graphql`
  fragment EndTeamPromptMutation_meeting on EndTeamPromptPayload {
    meeting {
      ...WholeMeetingSummary_meeting
    }
  }
`

const mutation = graphql`
  mutation EndTeamPromptMutation($meetingId: ID!) {
    endTeamPrompt(meetingId: $meetingId) {
      ...EndTeamPromptMutation_team @relay(mask: false) @alias
      ...EndTeamPromptMutation_meeting @relay(mask: false) @alias
    }
  }
`

export const endTeamPromptTeamOnNext: OnNextHandler<
  EndTeamPromptMutation_team$data,
  OnNextNavigateContext
> = (payload, context) => {
  const {meeting} = payload
  const {navigate} = context
  if (!meeting) return
  const {id: meetingId, summaryPageId} = meeting
  if (onMeetingRoute(window.location.pathname, [meetingId])) {
    if (summaryPageId) {
      const pageCode = GQLID.fromKey(summaryPageId)[0]
      navigate({to: '/pages/$pageSlug', params: {pageSlug: String(pageCode)}})
    }
  }
}

export const endTeamPromptTeamUpdater: SharedUpdater<EndTeamPromptMutation_team$data> = (
  payload,
  {store}
) => {
  const meeting = payload.getLinkedRecord('meeting') as RecordProxy
  const timelineEvent = payload.getLinkedRecord('timelineEvent') as RecordProxy
  handleAddTimelineEvent(meeting, timelineEvent, store)
  safeRemoveNodeFromArray(meeting?.getDataID(), payload.getLinkedRecord('team'), 'activeMeetings')
}

const EndTeamPromptMutation: StandardMutation<TEndTeamPromptMutation, NavigateMaybeLocalHandler> = (
  atmosphere,
  variables,
  {onError, onCompleted, navigate}
) => {
  return commitMutation<TEndTeamPromptMutation>(atmosphere, {
    mutation,
    variables,
    updater: (store) => {
      const payload = store.getRootField('endTeamPrompt')
      if (!payload) return
      const context = {atmosphere, store: store as any}
      endTeamPromptTeamUpdater(payload as any, context)
    },
    onCompleted: (res, errors) => {
      if (onCompleted) {
        onCompleted(res, errors)
      }
      const payload = res?.endTeamPrompt?.EndTeamPromptMutation_team
      if (!payload) return
      endTeamPromptTeamOnNext(payload, {
        atmosphere,
        navigate
      })
    },
    onError: onError ?? snackOnError(atmosphere)
  })
}

export default EndTeamPromptMutation
