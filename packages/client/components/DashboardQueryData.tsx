import {type ReactNode, Suspense, useEffect, useState} from 'react'
import type {PreloadedQuery} from 'react-relay'
import {createOperationDescriptor} from 'relay-runtime'
import dashboardQuery, {type DashboardQuery} from '../__generated__/DashboardQuery.graphql'
import DashboardQueryReader from './DashboardQueryReader'

interface Props {
  queryRef: PreloadedQuery<DashboardQuery>
  fallback?: ReactNode
  children: (data: DashboardQuery['response']) => ReactNode
}

const isLoaded = (queryRef: PreloadedQuery<DashboardQuery>) =>
  queryRef.environment.check(createOperationDescriptor(dashboardQuery, queryRef.variables))
    .status === 'available'

// Shows the fallback until the shell's query answers, so only this part of the shell waits for it.
// It switches when the answer arrives instead of suspending: React holds a Suspense reveal until 300ms after its
// fallback showed, which kept the shell's data off screen for that long when it landed just after the page
const DashboardQueryData = (props: Props) => {
  const {queryRef, fallback = null, children} = props
  const [loadedQueryRef, setLoadedQueryRef] = useState(() => (isLoaded(queryRef) ? queryRef : null))
  useEffect(() => {
    if (loadedQueryRef === queryRef) return
    const markLoaded = () => setLoadedQueryRef(queryRef)
    if (!queryRef.source) {
      markLoaded()
      return
    }
    // the source emits once its payload is in the store, and an error renders the reader to throw it
    const subscription = queryRef.source.subscribe({next: markLoaded, error: markLoaded})
    return () => subscription.unsubscribe()
  }, [queryRef, loadedQueryRef])
  if (loadedQueryRef !== queryRef) return fallback
  return (
    <Suspense fallback={fallback}>
      <DashboardQueryReader queryRef={queryRef}>{children}</DashboardQueryReader>
    </Suspense>
  )
}

export default DashboardQueryData
