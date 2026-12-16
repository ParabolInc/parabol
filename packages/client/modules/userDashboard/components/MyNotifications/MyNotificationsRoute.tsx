import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../../../routing/useQueryRefLease'
import MyNotifications from './MyNotifications'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/dashboardLayout/me/notifications')

const MyNotificationsRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <MyNotifications queryRef={queryRef} />
}

export default MyNotificationsRoute
