import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../../../routing/useQueryRefLease'
import MyIntegrations from './MyIntegrations'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/dashboardLayout/me/integrations')

const MyIntegrationsRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <MyIntegrations queryRef={queryRef} />
}

export default MyIntegrationsRoute
