import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../../../routing/useQueryRefLease'
import MySecurity from './MySecurity'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/dashboardLayout/me/security')

const MySecurityRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <MySecurity queryRef={queryRef} />
}

export default MySecurityRoute
