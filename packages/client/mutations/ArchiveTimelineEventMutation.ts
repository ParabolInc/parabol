import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import type {ArchiveTimelineEventMutation as TArchiveTimelineEventMutation} from '../__generated__/ArchiveTimelineEventMutation.graphql'
import type {ArchiveTimelineEventMutation_notification$data} from '../__generated__/ArchiveTimelineEventMutation_notification.graphql'
import type {SharedUpdater, SimpleMutation} from '../types/relayMutations'
import handleRemoveTimelineEvent from './handlers/handleRemoveTimelineEvent'
import {snackOnError} from './handlers/snackOnError'

graphql`
  fragment ArchiveTimelineEventMutation_notification on ArchiveTimelineEventPayload {
    timelineEvent {
      id
      isActive
    }
  }
`

const mutation = graphql`
  mutation ArchiveTimelineEventMutation($timelineEventId: ID!) {
    archiveTimelineEvent(timelineEventId: $timelineEventId) {
      ...ArchiveTimelineEventMutation_notification @relay(mask: false) @alias
    }
  }
`

export const archiveTimelineEventNotificationUpdater: SharedUpdater<
  ArchiveTimelineEventMutation_notification$data
> = (payload, {store}) => {
  const timelineEvent = payload.getLinkedRecord('timelineEvent')
  if (!timelineEvent) return
  const timelineEventId = timelineEvent.getValue('id')
  handleRemoveTimelineEvent(timelineEventId, store)
}

const ArchiveTimelineEventMutation: SimpleMutation<TArchiveTimelineEventMutation> = (
  atmosphere,
  variables
) => {
  return commitMutation<TArchiveTimelineEventMutation>(atmosphere, {
    mutation,
    variables,
    onError: snackOnError(atmosphere),
    updater: (store) => {
      handleRemoveTimelineEvent(variables.timelineEventId, store)
    },
    optimisticUpdater: (store) => {
      handleRemoveTimelineEvent(variables.timelineEventId, store)
    }
  })
}

export default ArchiveTimelineEventMutation
