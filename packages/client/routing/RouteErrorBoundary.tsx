import {useRouterState} from '@tanstack/react-router'
import type {ReactNode} from 'react'
import ErrorBoundary from '../components/ErrorBoundary'

interface Props {
  children: ReactNode
}

// Shows a page's error in the page's place and clears it on the next navigation, even one back to the same page
const RouteErrorBoundary = (props: Props) => {
  const {children} = props
  const resolvedLocationKey = useRouterState({
    select: (state) => state.resolvedLocation?.state.__TSR_key
  })
  return <ErrorBoundary resetKey={resolvedLocationKey}>{children}</ErrorBoundary>
}

export default RouteErrorBoundary
