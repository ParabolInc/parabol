import {getRouteApi} from '@tanstack/react-router'
import useSubscription from '../../../hooks/useSubscription'
import useQueryRefLease from '../../../routing/useQueryRefLease'
import SupportSubscription from '../../../subscriptions/SupportSubscription'
import SupportInboxPage from './SupportInboxPage'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/admin/support')

const SupportInboxRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  useSubscription(SupportSubscription)
  return <SupportInboxPage queryRef={queryRef} />
}

export default SupportInboxRoute
