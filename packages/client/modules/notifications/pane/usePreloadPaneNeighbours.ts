import {rootRouteId, useRouteContext} from '@tanstack/react-router'
import {useEffect} from 'react'
import {getRequestIdentifier} from 'relay-runtime'
import getPaneNeighbourTargets from './getPaneNeighbourTargets'
import getPaneQuery, {type PaneTarget} from './getPaneQuery'

export const PANE_PRELOAD_SETTLE_MS = 200

const usePreloadPaneNeighbours = (
  rowIds: readonly string[],
  getKind: (id: string) => PaneTarget['kind'] | null,
  selectedRowId: string | null
) => {
  const {queryRefs} = useRouteContext({from: rootRouteId})
  const paneQueriesByKey = new Map(
    getPaneNeighbourTargets(rowIds, getKind, selectedRowId).map((target) => {
      const paneQuery = getPaneQuery(target)
      return [getRequestIdentifier(paneQuery.query.params, paneQuery.variables), paneQuery]
    })
  )
  const neighbourKeys = [...paneQueriesByKey.keys()].join(' ')
  useEffect(() => {
    if (paneQueriesByKey.size === 0) return
    const releases: (() => void)[] = []
    const settleTimer = setTimeout(() => {
      paneQueriesByKey.forEach(({query, variables}) => {
        const queryRef = queryRefs.start(query, variables, {fetchPolicy: 'store-and-network'})
        releases.push(queryRefs.lease(queryRef))
      })
    }, PANE_PRELOAD_SETTLE_MS)
    return () => {
      clearTimeout(settleTimer)
      releases.forEach((release) => release())
    }
  }, [queryRefs, neighbourKeys])
}

export default usePreloadPaneNeighbours
