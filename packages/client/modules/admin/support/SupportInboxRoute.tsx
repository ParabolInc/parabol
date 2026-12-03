import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../../routing/useQueryRefLease'
import SupportInboxPage from './SupportInboxPage'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/admin/support')

const SupportInboxRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <SupportInboxPage queryRef={queryRef} />
}

export default SupportInboxRoute
