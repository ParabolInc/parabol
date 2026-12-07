import graphql from 'babel-plugin-relay/macro'
import {startTransition, useEffect, useMemo, useRef, useState} from 'react'
import {useRefetchableFragment} from 'react-relay'
import type {HistoryPageSearchQuery} from '../../../__generated__/HistoryPageSearchQuery.graphql'
import type {useHistoryPageSearch_query$key} from '../../../__generated__/useHistoryPageSearch_query.graphql'
import {useDebouncedSearch} from '../../../hooks/useDebouncedSearch'
import getHistoryPageOptions from './getHistoryPageOptions'

const PAGE_SEARCH_DEBOUNCE_MS = 250

const useHistoryPageSearch = (queryRef: useHistoryPageSearch_query$key) => {
  const [data, refetch] = useRefetchableFragment<
    HistoryPageSearchQuery,
    useHistoryPageSearch_query$key
  >(
    graphql`
      fragment useHistoryPageSearch_query on Query
      @refetchable(queryName: "HistoryPageSearchQuery") {
        viewer {
          historyPages(search: $pageSearch, first: 50) {
            id
            title
            isSyncedBlock
            access {
              viewer
            }
            team {
              name
            }
          }
        }
      }
    `,
    queryRef
  )
  const [pageQuery, setPageQuery] = useState('')
  const {debouncedSearch} = useDebouncedSearch(pageQuery, PAGE_SEARCH_DEBOUNCE_MS)
  const pageSearch = debouncedSearch.trim() || null
  const searchedPageSearchRef = useRef<string | null>(null)
  useEffect(() => {
    if (pageSearch === searchedPageSearchRef.current) return
    searchedPageSearchRef.current = pageSearch
    startTransition(() => {
      refetch({pageSearch}, {fetchPolicy: 'store-or-network'})
    })
  }, [pageSearch, refetch])
  const {historyPages} = data.viewer
  const pageOptions = useMemo(() => getHistoryPageOptions(historyPages), [historyPages])
  return {pageOptions, searchPages: setPageQuery}
}

export default useHistoryPageSearch
