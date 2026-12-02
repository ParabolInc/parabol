import {useParams} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePaginationFragment} from 'react-relay'
import type {SupportInboxList_query$key} from '../../../__generated__/SupportInboxList_query.graphql'
import type {SupportInboxListPaginationQuery} from '../../../__generated__/SupportInboxListPaginationQuery.graphql'
import type {SupportInboxFilterEnum} from '../../../__generated__/SupportInboxPageQuery.graphql'
import useLoadNextOnScrollBottom from '../../../hooks/useLoadNextOnScrollBottom'
import getSupportInboxEmptyLine from './getSupportInboxEmptyLine'
import {SUPPORT_INBOX_PAGE_SIZE} from './parseSupportInboxSearch'
import SupportInboxRow from './SupportInboxRow'

interface Props {
  query: SupportInboxList_query$key
  filter: SupportInboxFilterEnum
  search: string | null
}

const SupportInboxList = ({query: queryRef, filter, search}: Props) => {
  const paginationRes = usePaginationFragment<
    SupportInboxListPaginationQuery,
    SupportInboxList_query$key
  >(
    graphql`
      fragment SupportInboxList_query on Query
      @refetchable(queryName: "SupportInboxListPaginationQuery") {
        viewer {
          supportInbox {
            threads(filter: $filter, search: $search, first: $first, after: $after)
              @connection(key: "SupportInboxList_threads", filters: ["filter", "search"]) {
              edges {
                node {
                  id
                  ...SupportInboxRow_thread
                }
              }
            }
          }
        }
      }
    `,
    queryRef
  )
  const lastItem = useLoadNextOnScrollBottom(
    paginationRes,
    {rootMargin: '8px'},
    SUPPORT_INBOX_PAGE_SIZE
  )
  const {threadId: openThreadId} = useParams({strict: false})
  const edges = paginationRes.data.viewer.supportInbox?.threads.edges ?? []
  if (edges.length === 0) {
    return (
      <p className='break-words p-6 text-center text-fg-secondary text-sm'>
        {getSupportInboxEmptyLine(filter, search)}
      </p>
    )
  }
  return (
    <div className='min-h-0 flex-1 overflow-y-auto'>
      {edges.map(({node}) => (
        <SupportInboxRow key={node.id} thread={node} isSelected={node.id === openThreadId} />
      ))}
      {lastItem}
    </div>
  )
}

export default SupportInboxList
