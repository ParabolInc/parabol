import graphql from 'babel-plugin-relay/macro'
import {startTransition, useEffect, useMemo, useRef, useState} from 'react'
import {fetchQuery, useFragment, useRefetchableFragment, useRelayEnvironment} from 'react-relay'
import type {HistoryPageSearchQuery as HistoryPageSearchQueryTypes} from '../../../__generated__/HistoryPageSearchQuery.graphql'
import HistoryPageSearchQuery from '../../../__generated__/HistoryPageSearchQuery.graphql'
import type {useHistoryPageSearch_query$key} from '../../../__generated__/useHistoryPageSearch_query.graphql'
import {useDebouncedSearch} from '../../../hooks/useDebouncedSearch'
import getHistoryPageOptions from './getHistoryPageOptions'

const PAGE_SEARCH_DEBOUNCE_MS = 250

const pageSearchFragment = graphql`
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
`

const useHistoryPageSearch = (queryRef: useHistoryPageSearch_query$key) => {
  const environment = useRelayEnvironment()
  const [data, refetch] = useRefetchableFragment<
    HistoryPageSearchQueryTypes,
    useHistoryPageSearch_query$key
  >(pageSearchFragment, queryRef)
  const newestData = useFragment<useHistoryPageSearch_query$key>(pageSearchFragment, queryRef)
  const [pageQuery, setPageQuery] = useState('')
  const {debouncedSearch} = useDebouncedSearch(pageQuery, PAGE_SEARCH_DEBOUNCE_MS)
  const pageSearch = debouncedSearch.trim() || null
  const lastSearchRef = useRef<{refetch: typeof refetch; pageSearch: string | null}>({
    refetch,
    pageSearch: null
  })
  useEffect(() => {
    const lastSearch = lastSearchRef.current
    const isReset = lastSearch.refetch !== refetch
    lastSearchRef.current = {refetch, pageSearch}
    if (isReset ? pageSearch === null : pageSearch === lastSearch.pageSearch) return
    const variables = {pageSearch}
    const subscription = fetchQuery<HistoryPageSearchQueryTypes>(
      environment,
      HistoryPageSearchQuery,
      variables,
      {fetchPolicy: 'store-or-network'}
    ).subscribe({
      complete: () => {
        startTransition(() => {
          refetch(variables, {fetchPolicy: 'store-only'})
        })
      },
      error: () => {}
    })
    return () => subscription.unsubscribe()
  }, [environment, pageSearch, refetch])
  const {historyPages} = data.viewer
  const pageOptions = useMemo(() => getHistoryPageOptions(historyPages), [historyPages])
  const newestHistoryPages = newestData.viewer.historyPages
  const newestPageOptions = useMemo(
    () => getHistoryPageOptions(newestHistoryPages),
    [newestHistoryPages]
  )
  return {pageOptions, newestPageOptions, searchPages: setPageQuery}
}

export default useHistoryPageSearch
