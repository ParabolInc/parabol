import {getRouteApi} from '@tanstack/react-router'
import useQueryRefLease from '../../routing/useQueryRefLease'
import MattermostConnect from './MattermostConnect'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/mattermost/connect')

const MattermostConnectRoute = () => {
  const {queryRef, serverUrl} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  return <MattermostConnect queryRef={queryRef} serverUrl={serverUrl} />
}

export default MattermostConnectRoute
