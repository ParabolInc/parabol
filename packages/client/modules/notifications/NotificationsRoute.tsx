import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {NotificationsRouteQuery} from '../../__generated__/NotificationsRouteQuery.graphql'
import useQueryRefLease from '../../routing/useQueryRefLease'
import NotificationsPage from './NotificationsPage'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/dashboardLayout/notifications')

const NotificationsRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  const {viewer} = usePreloadedQuery<NotificationsRouteQuery>(
    graphql`
      query NotificationsRouteQuery($first: PositiveInt!, $readAfter: DateTime!) {
        viewer {
          ...useIsNotificationsEnabled_viewer @relay(mask: false)
          ...NotificationsPage_viewer
        }
      }
    `,
    queryRef
  )
  return <NotificationsPage viewerRef={viewer} readAfter={queryRef.variables.readAfter} />
}

export default NotificationsRoute
