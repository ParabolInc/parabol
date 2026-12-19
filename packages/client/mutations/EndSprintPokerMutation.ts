import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {RecordProxy} from 'relay-runtime'
import type {EndSprintPokerMutation_team$data} from '~/__generated__/EndSprintPokerMutation_team.graphql'
import onMeetingRoute from '~/utils/onMeetingRoute'
import type {EndSprintPokerMutation as TEndSprintPokerMutation} from '../__generated__/EndSprintPokerMutation.graphql'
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
import handleRemoveTasks from './handlers/handleRemoveTasks'
import {snackOnError} from './handlers/snackOnError'
import popEndMeetingToast from './toasts/popEndMeetingToast'

graphql`
  fragment EndSprintPokerMutation_team on EndSprintPokerPayload {
    isKill
    meeting {
      id
      endedAt
      autoEndsAt
      teamId
      commentCount
      storyCount
      name
      phases {
        phaseType
        ... on EstimatePhase {
          stages {
            id
          }
        }
      }
      locked
      organization {
        id
        viewerOrganizationUser {
          id
        }
      }
      summaryPageId
    }
    team {
      id
    }
    timelineEvent {
      teamId
      ...TimelineEventPokerComplete_timelineEvent @relay(mask: false) @alias
      ...HistoryMeetingRow_timelineEvent @relay(mask: false)
    }
    removedTaskIds
  }
`

const mutation = graphql`
  mutation EndSprintPokerMutation($meetingId: ID!) {
    endSprintPoker(meetingId: $meetingId) {
      ...EndSprintPokerMutation_team @relay(mask: false) @alias
    }
  }
`

export const endSprintPokerTeamOnNext: OnNextHandler<
  EndSprintPokerMutation_team$data,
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

export const endSprintPokerTeamUpdater: SharedUpdater<EndSprintPokerMutation_team$data> = (
  payload,
  {store}
) => {
  const removedTaskIds = payload.getValue('removedTaskIds')
  handleRemoveTasks(removedTaskIds as any, store)

  const meeting = payload.getLinkedRecord('meeting') as RecordProxy
  const timelineEvent = payload.getLinkedRecord('timelineEvent') as RecordProxy
  handleAddTimelineEvent(meeting, timelineEvent, store)
  safeRemoveNodeFromArray(meeting?.getDataID(), payload.getLinkedRecord('team'), 'activeMeetings')
}

const EndSprintPokerMutation: StandardMutation<
  TEndSprintPokerMutation,
  NavigateMaybeLocalHandler
> = (atmosphere, variables, {onError, onCompleted, navigate}) => {
  return commitMutation<TEndSprintPokerMutation>(atmosphere, {
    mutation,
    variables,
    updater: (store) => {
      const payload = store.getRootField('endSprintPoker')
      if (!payload) return
      const context = {atmosphere, store: store as any}
      endSprintPokerTeamUpdater(payload as any, context)
    },
    onCompleted: (res, errors) => {
      if (onCompleted) {
        onCompleted(res, errors)
      }
      const payload = res.endSprintPoker.EndSprintPokerMutation_team
      if (!payload) return
      endSprintPokerTeamOnNext(payload, {
        atmosphere,
        navigate
      })
    },
    onError: onError ?? snackOnError(atmosphere)
  })
}

export default EndSprintPokerMutation
