import {useEffect, useState} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import {
  createOperationDescriptor,
  type GraphQLTaggedNode,
  getRequest,
  type OperationType
} from 'relay-runtime'

// Relay 21 reads null without suspending for a null reference, as its Flow types say, but its TypeScript types leave that out
const usePreloadedQueryOrNull = usePreloadedQuery as <TQuery extends OperationType>(
  query: GraphQLTaggedNode,
  queryRef: PreloadedQuery<TQuery> | null
) => TQuery['response'] | null

const isInStore = (query: GraphQLTaggedNode, queryRef: PreloadedQuery<OperationType>) => {
  const operation = createOperationDescriptor(getRequest(query), queryRef.variables)
  return queryRef.environment.check(operation).status === 'available'
}

// The query's data, or null until it answers (or with no reference), for a layout that draws before its own query does.
// It never suspends, because React holds a Suspense reveal until 300ms after its fallback showed, even for an answer that
// arrives at once
const usePreloadedQueryOnceLoaded = <TQuery extends OperationType>(
  query: GraphQLTaggedNode,
  queryRef: PreloadedQuery<TQuery> | null
) => {
  const [loadedQueryRef, setLoadedQueryRef] = useState(() =>
    queryRef && isInStore(query, queryRef) ? queryRef : null
  )
  useEffect(() => {
    if (!queryRef || loadedQueryRef === queryRef) return
    const markLoaded = () => setLoadedQueryRef(queryRef)
    if (!queryRef.source) {
      markLoaded()
      return
    }
    // the source emits once its payload is in the store, and on an error usePreloadedQuery throws it
    const subscription = queryRef.source.subscribe({next: markLoaded, error: markLoaded})
    return () => subscription.unsubscribe()
  }, [queryRef, loadedQueryRef])
  return usePreloadedQueryOrNull<TQuery>(
    query,
    queryRef && loadedQueryRef === queryRef ? queryRef : null
  )
}

export default usePreloadedQueryOnceLoaded
