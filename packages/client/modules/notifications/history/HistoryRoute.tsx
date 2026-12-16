import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {HistoryRouteQuery} from '../../../__generated__/HistoryRouteQuery.graphql'
import useQueryRefLease from '../../../routing/useQueryRefLease'
import HistoryPage from './HistoryPage'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/dashboardLayout/notifications/history')

const HistoryRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  const {scope: loadedScope} = routeApi.useLoaderDeps()
  useQueryRefLease(queryRef)
  const query = usePreloadedQuery<HistoryRouteQuery>(
    graphql`
      query HistoryRouteQuery(
        $first: PositiveInt!
        $after: String
        $scope: NotificationScopeInput
        $meetingTypes: [MeetingTypeEnum!]
        $includeNotifications: Boolean
        $pageSearch: String
      ) {
        ...useHistoryRows_query
        ...useHistoryPageSearch_query
        viewer {
          ...useIsNotificationsEnabled_viewer @relay(mask: false)
          ...HistoryPage_viewer
        }
      }
    `,
    queryRef
  )
  return <HistoryPage queryRef={query} viewerRef={query.viewer} loadedScope={loadedScope} />
}

export default HistoryRoute
