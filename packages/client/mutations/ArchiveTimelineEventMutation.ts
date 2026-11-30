import graphql from 'babel-plugin-relay/macro'
import {commitMutation} from 'react-relay'
import {ConnectionHandler, type RecordSourceSelectorProxy} from 'relay-runtime'
import safeRemoveNodeFromConn from '~/utils/relay/safeRemoveNodeFromConn'
import type {ArchiveTimelineEventMutation as TArchiveTimelineEventMutation} from '../__generated__/ArchiveTimelineEventMutation.graphql'
import type {ArchiveTimelineEventMutation_notification$data} from '../__generated__/ArchiveTimelineEventMutation_notification.graphql'
import type {SharedUpdater, SimpleMutation} from '../types/relayMutations'
import {parseQueryParams} from '../utils/useQueryParameterParser'
import getUserTimelineEventsConn from './connections/getUserTimelineEventsConn'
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

const handleRemoveTimelineEvent = (timelineEventId: string, store: RecordSourceSelectorProxy) => {
  const viewer = store.getRoot().getLinkedRecord('viewer')!
  const {teamIds, eventTypes} = parseQueryParams(viewer.getDataID(), window.location.search)
  const activeTimelineEventsConn = getUserTimelineEventsConn(
    viewer,
    null,
    teamIds,
    eventTypes,
    false // showArchived
  )
  safeRemoveNodeFromConn(timelineEventId, activeTimelineEventsConn)

  const archivedTimelineEvent = store.get(timelineEventId)
  const createdAt = archivedTimelineEvent?.getValue('createdAt')
  const archivedTimelineEventsConn = getUserTimelineEventsConn(
    viewer,
    null,
    teamIds,
    eventTypes,
    true
  )
  if (archivedTimelineEvent && createdAt && archivedTimelineEventsConn) {
    const archivedEdge = ConnectionHandler.createEdge(
      store,
      archivedTimelineEventsConn,
      archivedTimelineEvent,
      'TimelineEventEdge'
    )
    archivedEdge.setValue(createdAt, 'cursor')
    ConnectionHandler.insertEdgeBefore(archivedTimelineEventsConn, archivedEdge)
  }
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
      const payload = store.getRootField('archiveTimelineEvent')
      archiveTimelineEventNotificationUpdater(payload as any, {
        atmosphere,
        store
      })
    },
    optimisticUpdater: (store) => {
      const {timelineEventId} = variables
      handleRemoveTimelineEvent(timelineEventId, store)
    }
  })
}

export default ArchiveTimelineEventMutation
