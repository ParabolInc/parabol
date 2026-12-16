import {ConnectionHandler, type RecordSourceSelectorProxy} from 'relay-runtime'
import safeRemoveNodeFromConn from '../../utils/relay/safeRemoveNodeFromConn'
import {parseQueryParams} from '../../utils/useQueryParameterParser'
import getHistoryConns from '../connections/getHistoryConns'
import getUserTimelineEventsConn from '../connections/getUserTimelineEventsConn'

const handleRemoveTimelineEvent = (timelineEventId: string, store: RecordSourceSelectorProxy) => {
  const viewer = store.getRoot().getLinkedRecord('viewer')!
  const {teamIds, eventTypes} = parseQueryParams(viewer.getDataID(), window.location.search)
  const activeTimelineEventsConn = getUserTimelineEventsConn(
    viewer,
    null,
    teamIds,
    eventTypes,
    false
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

  if (!archivedTimelineEvent) return
  const teamId =
    archivedTimelineEvent.getLinkedRecord('team')?.getValue('id') ??
    archivedTimelineEvent.getValue('teamId')
  for (const historyConnection of getHistoryConns(
    viewer,
    typeof teamId === 'string' ? teamId : null
  )) {
    safeRemoveNodeFromConn(timelineEventId, historyConnection)
  }
}

export default handleRemoveTimelineEvent
