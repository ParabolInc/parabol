import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {RecordProxy} from 'relay-runtime'
import type {EndRetrospectiveMutation_notification$data} from '~/__generated__/EndRetrospectiveMutation_notification.graphql'
import type {EndRetrospectiveMutation_team$data} from '~/__generated__/EndRetrospectiveMutation_team.graphql'
import onMeetingRoute from '~/utils/onMeetingRoute'
import type {EndRetrospectiveMutation as TEndRetrospectiveMutation} from '../__generated__/EndRetrospectiveMutation.graphql'
import {RetroDemo} from '../types/constEnums'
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
import handleRemoveSuggestedActions from './handlers/handleRemoveSuggestedActions'
import handleRemoveTasks from './handlers/handleRemoveTasks'
import {snackOnError} from './handlers/snackOnError'
import popEndMeetingToast from './toasts/popEndMeetingToast'

graphql`
  fragment EndRetrospectiveMutation_team on EndRetrospectivePayload {
    isKill
    meeting {
      id
      endedAt
      autoEndsAt
      teamId
      commentCount
      reflectionCount
      taskCount
      topicCount
      transcription {
        speaker
        words
      }
      summaryPageId
    }
    team {
      id
    }
    timelineEvent {
      teamId
      ...TimelineEventCompletedRetroMeeting_timelineEvent @relay(mask: false) @alias
      ...HistoryMeetingRow_timelineEvent @relay(mask: false)
    }
    updatedTaskIds
  }
`

graphql`
  fragment EndRetrospectiveMutation_notification on EndRetrospectivePayload {
    removedSuggestedActionId
  }
`

graphql`
  fragment EndRetrospectiveMutation_meeting on EndRetrospectivePayload {
    meeting {
      ...WholeMeetingSummary_meeting
      taskCount
    }
  }
`

const mutation = graphql`
  mutation EndRetrospectiveMutation($meetingId: ID!) {
    endRetrospective(meetingId: $meetingId) {
      ...EndRetrospectiveMutation_notification @relay(mask: false) @alias
      ...EndRetrospectiveMutation_team @relay(mask: false) @alias
      ...EndRetrospectiveMutation_meeting @relay(mask: false) @alias
    }
  }
`

export const endRetrospectiveTeamOnNext: OnNextHandler<
  EndRetrospectiveMutation_team$data,
  OnNextNavigateContext
> = (payload, context) => {
  const {isKill, meeting} = payload
  const {atmosphere, navigate} = context
  if (!meeting) return
  const {id: meetingId, teamId, summaryPageId} = meeting
  if (meetingId === RetroDemo.MEETING_ID) {
    if (isKill) {
      window.localStorage.removeItem('retroDemo')
      navigate({to: '/create-account'})
    } else {
      navigate({to: '/retrospective-demo-summary'})
    }
  } else if (onMeetingRoute(window.location.pathname, [meetingId])) {
    if (isKill) {
      navigate({to: '/team/$teamId', params: {teamId}})
      popEndMeetingToast(atmosphere, meetingId)
    } else if (summaryPageId) {
      const pageCode = GQLID.fromKey(summaryPageId)[0]
      navigate({to: '/pages/$pageSlug', params: {pageSlug: String(pageCode)}})
    }
  }
}

export const endRetrospectiveNotificationUpdater: SharedUpdater<
  EndRetrospectiveMutation_notification$data
> = (payload, {store}) => {
  const removedSuggestedActionId = payload.getValue('removedSuggestedActionId')
  handleRemoveSuggestedActions(removedSuggestedActionId, store)
}

export const endRetrospectiveTeamUpdater: SharedUpdater<EndRetrospectiveMutation_team$data> = (
  payload,
  {store}
) => {
  const meeting = payload.getLinkedRecord('meeting') as RecordProxy
  const timelineEvent = payload.getLinkedRecord('timelineEvent') as RecordProxy
  const updatedTaskIds = payload.getValue('updatedTaskIds')
  handleAddTimelineEvent(meeting, timelineEvent, store)
  safeRemoveNodeFromArray(meeting?.getDataID(), payload.getLinkedRecord('team'), 'activeMeetings')
  // Tasks archived by the Review Tasks phase: remove them from active task
  // connections so the UI immediately reflects the archive (full record stays in the
  // store, so archive views can still load them).
  handleRemoveTasks(updatedTaskIds as any, store)
}

const EndRetrospectiveMutation: StandardMutation<
  TEndRetrospectiveMutation,
  NavigateMaybeLocalHandler
> = (atmosphere, variables, {onError, onCompleted, navigate}) => {
  return commitMutation<TEndRetrospectiveMutation>(atmosphere, {
    mutation,
    variables,
    updater: (store) => {
      const payload = store.getRootField('endRetrospective')
      if (!payload) return
      const context = {atmosphere, store: store as any}
      endRetrospectiveNotificationUpdater(payload as any, context)
      endRetrospectiveTeamUpdater(payload as any, context)
    },
    onCompleted: (res, errors) => {
      if (onCompleted) {
        onCompleted(res, errors)
      }
      const payload = res.endRetrospective.EndRetrospectiveMutation_team
      if (!payload) return
      endRetrospectiveTeamOnNext(payload, {
        atmosphere,
        navigate
      })
    },
    onError: onError ?? snackOnError(atmosphere)
  })
}

export default EndRetrospectiveMutation
