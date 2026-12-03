import type {ReactNode} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import dashboardQuery, {type DashboardQuery} from '../__generated__/DashboardQuery.graphql'

interface Props {
  queryRef: PreloadedQuery<DashboardQuery>
  children: (data: DashboardQuery['response']) => ReactNode
}

const DashboardQueryReader = (props: Props) => {
  const {queryRef, children} = props
  const data = usePreloadedQuery<DashboardQuery>(dashboardQuery, queryRef)
  return children(data)
}

export default DashboardQueryReader
