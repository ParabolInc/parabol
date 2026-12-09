import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {usePaginationFragment} from 'react-relay'
import type {HistoryListPaginationQuery} from '../../../__generated__/HistoryListPaginationQuery.graphql'
import type {
  useHistoryRows_query$data,
  useHistoryRows_query$key
} from '../../../__generated__/useHistoryRows_query.graphql'
import groupNotificationBursts from '../groupNotificationBursts'
import listNotificationNode from '../listNotificationNode'
import type {
  HistoryMeetingRowData,
  HistoryNotificationRow,
  HistoryRow,
  HistoryWhatsNewRowData
} from './HistoryRow'

interface LoadedHistory {
  rows: readonly HistoryRow[]
  leftTeamNotificationIds: ReadonlySet<string>
}

type HistoryNode = NonNullable<
  useHistoryRows_query$data['viewer']['history']['edges'][number]['node']
>

const isNotificationNode = (
  node: HistoryNode
): node is HistoryNode & Required<Pick<HistoryNode, 'status' | 'type'>> =>
  node.status !== undefined && node.type !== undefined

const isTimelineEventNode = (
  node: HistoryNode
): node is HistoryNode & Required<Pick<HistoryNode, 'isActive'>> => node.isActive !== undefined

const isWhatsNewEntryNode = (node: HistoryNode) => node.__typename === 'WhatsNewEntry'

const useHistoryRows = (queryRef: useHistoryRows_query$key) => {
  const {data, hasNext, isLoadingNext, loadNext} = usePaginationFragment<
    HistoryListPaginationQuery,
    useHistoryRows_query$key
  >(
    graphql`
      fragment useHistoryRows_query on Query
      @refetchable(queryName: "HistoryListPaginationQuery") {
        viewer {
          teams {
            id
          }
          history(first: $first, after: $after, scope: $scope)
            @connection(key: "HistoryList_history", filters: ["scope"]) {
            edges {
              node {
                __typename
                id
                createdAt
                ... on Notification {
                  status
                  type
                  ...NotificationListRow_notification
                  ...getNotificationFacets_notification
                }
                ... on TimelineEvent {
                  isActive
                  eventTeam: team {
                    id
                    name
                  }
                  ...HistoryMeetingRow_timelineEvent
                }
                ... on WhatsNewEntry {
                  ...WhatsNewListRow_whatsNewEntry
                }
              }
            }
          }
        }
      }
    `,
    queryRef
  )
  const {teams, history: historyConnection} = data.viewer
  const viewerTeamIds: ReadonlySet<string> = useMemo(
    () => new Set(teams.map(({id}) => id)),
    [teams]
  )
  const {rows, leftTeamNotificationIds} = useMemo((): LoadedHistory => {
    const unburstedRows: HistoryRow[] = []
    const leftTeamNotificationIds = new Set<string>()
    for (const {node} of historyConnection.edges) {
      if (!node) continue
      if (isTimelineEventNode(node)) {
        if (!node.isActive) continue
        unburstedRows.push({
          kind: 'meeting',
          id: node.id,
          createdAt: node.createdAt,
          burstCandidate: null,
          burst: null,
          scope: {kind: 'team', option: node.eventTeam ?? null},
          timelineEventRef: node
        })
      } else if (isWhatsNewEntryNode(node)) {
        unburstedRows.push({
          kind: 'whatsNew',
          id: node.id,
          createdAt: node.createdAt,
          burstCandidate: null,
          burst: null,
          scope: null,
          whatsNewEntryRef: node
        })
      } else if (isNotificationNode(node)) {
        const listing = listNotificationNode(node, viewerTeamIds)
        if (listing.kind === 'leftTeam') leftTeamNotificationIds.add(listing.id)
        if (listing.kind === 'listed') {
          unburstedRows.push({...listing.notification, kind: 'notification'})
        }
      }
    }
    return {
      rows: groupNotificationBursts<
        HistoryNotificationRow,
        HistoryMeetingRowData | HistoryWhatsNewRowData
      >(unburstedRows),
      leftTeamNotificationIds
    }
  }, [historyConnection.edges, viewerTeamIds])
  return {
    rows,
    leftTeamNotificationIds,
    viewerTeamIds,
    hasNext,
    isLoadingNext,
    loadNext
  }
}

export default useHistoryRows
