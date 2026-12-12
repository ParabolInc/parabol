import {rootRouteId, useRouteContext} from '@tanstack/react-router'
import {useMemo} from 'react'
import type {PreloadedQuery} from 'react-relay'
import {getRequestIdentifier, type OperationType} from 'relay-runtime'
import useQueryRefLease from '../../../routing/useQueryRefLease'
import getPaneQuery, {type PaneTarget} from './getPaneQuery'

const usePaneQueryRef = <TQuery extends OperationType>(
  target: PaneTarget
): PreloadedQuery<TQuery> => {
  const {queryRefs} = useRouteContext({from: rootRouteId})
  const {query, variables} = getPaneQuery(target)
  const requestKey = getRequestIdentifier(query.params, variables)
  const queryRef = useMemo(
    () => queryRefs.start<TQuery>(query, variables, {fetchPolicy: 'store-and-network'}),
    [queryRefs, requestKey]
  )
  useQueryRefLease(queryRef)
  return queryRef
}

export default usePaneQueryRef
