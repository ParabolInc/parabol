import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../../routing/useQueryRefLease'
import StaffThreadView from './StaffThreadView'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/admin/support/$threadId')

const SupportThreadRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <StaffThreadView queryRef={queryRef} />
}

export default SupportThreadRoute
