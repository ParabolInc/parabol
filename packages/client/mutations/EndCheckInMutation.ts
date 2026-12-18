import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {RecordProxy} from 'relay-runtime'
import type {EndCheckInMutation_notification$data} from '~/__generated__/EndCheckInMutation_notification.graphql'
import type {EndCheckInMutation_team$data} from '~/__generated__/EndCheckInMutation_team.graphql'
import onMeetingRoute from '~/utils/onMeetingRoute'
import type {EndCheckInMutation as TEndCheckInMutation} from '../__generated__/EndCheckInMutation.graphql'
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
import handleUpsertTasks from './handlers/handleUpsertTasks'
import {snackOnError} from './handlers/snackOnError'
import popEndMeetingToast from './toasts/popEndMeetingToast'

graphql`
  fragment EndCheckInMutation_team on EndCheckInPayload {
    isKill
    meeting {
      id
      endedAt
      autoEndsAt
      teamId
      agendaItemCount
      commentCount
      taskCount
      summaryPageId
    }
    removedTaskIds
    team {
      id
      agendaItems {
        id
      }
    }
    timelineEvent {
      teamId
      ...TimelineEventCompletedActionMeeting_timelineEvent @relay(mask: false) @alias
      ...HistoryMeetingRow_timelineEvent @relay(mask: false)
    }
    updatedTasks {
      id
      content
      tags
      teamId
      discussionId
      meetingId
      updatedAt
      userId
    }
  }
`

graphql`
  fragment EndCheckInMutation_notification on EndCheckInPayload {
    removedSuggestedActionId
  }
`

const mutation = graphql`
  mutation EndCheckInMutation($meetingId: ID!) {
    endCheckIn(meetingId: $meetingId) {
      ...EndCheckInMutation_notification @relay(mask: false) @alias
      ...EndCheckInMutation_team @relay(mask: false) @alias
    }
  }
`
export const endCheckInTeamOnNext: OnNextHandler<
  EndCheckInMutation_team$data,
  OnNextNavigateContext
> = (payload, context) => {
  const {isKill, meeting} = payload
  const {atmosphere, navigate} = context
  if (!meeting) return
  const {id: meetingId, teamId, summaryPageId} = meeting
  if (onMeetingRoute(window.location.pathname, [meetingId])) {
    if (isKill) {
      navigate({to: '/team/$teamId', params: {teamId}})
      popEndMeetingToast(atmosphere, meetingId)
    } else if (summaryPageId) {
      const pageCode = GQLID.fromKey(summaryPageId)[0]
      navigate({to: '/pages/$pageSlug', params: {pageSlug: String(pageCode)}})
    }
  }
}

export const endCheckInNotificationUpdater: SharedUpdater<EndCheckInMutation_notification$data> = (
  payload,
  {store}
) => {
  const removedSuggestedActionId = payload.getValue('removedSuggestedActionId')
  handleRemoveSuggestedActions(removedSuggestedActionId, store)
}

export const endCheckInTeamUpdater: SharedUpdater<EndCheckInMutation_team$data> = (
  payload,
  {store}
) => {
  const updatedTasks = payload.getLinkedRecords('updatedTasks')
  const removedTaskIds = payload.getValue('removedTaskIds')
  const meeting = payload.getLinkedRecord('meeting') as RecordProxy
  const timelineEvent = payload.getLinkedRecord('timelineEvent') as RecordProxy
  handleAddTimelineEvent(meeting, timelineEvent, store)
  safeRemoveNodeFromArray(meeting?.getDataID(), payload.getLinkedRecord('team'), 'activeMeetings')
  handleRemoveTasks(removedTaskIds as any, store)
  handleUpsertTasks(updatedTasks as any, store)
}

const EndCheckInMutation: StandardMutation<TEndCheckInMutation, NavigateMaybeLocalHandler> = (
  atmosphere,
  variables,
  {onError, onCompleted, navigate}
) => {
  return commitMutation<TEndCheckInMutation>(atmosphere, {
    mutation,
    variables,
    updater: (store) => {
      const payload = store.getRootField('endCheckIn')
      if (!payload) return
      const context = {atmosphere, store: store as any}
      endCheckInNotificationUpdater(payload as any, context)
      endCheckInTeamUpdater(payload as any, context)
    },
    onCompleted: (res, errors) => {
      if (onCompleted) {
        onCompleted(res, errors)
      }
      const payload = res.endCheckIn.EndCheckInMutation_team
      if (!payload) return
      endCheckInTeamOnNext(payload, {atmosphere, navigate})
    },
    onError: onError ?? snackOnError(atmosphere)
  })
}

export default EndCheckInMutation
