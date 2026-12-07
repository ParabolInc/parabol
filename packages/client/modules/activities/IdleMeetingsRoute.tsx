import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {IdleMeetingsRouteQuery} from '../../__generated__/IdleMeetingsRouteQuery.graphql'
import useQueryRefLease from '../../routing/useQueryRefLease'
import IdleMeetings from './IdleMeetings'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/dashboardLayout/meetings/idle')

const IdleMeetingsRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  const {viewer} = usePreloadedQuery<IdleMeetingsRouteQuery>(
    graphql`
      query IdleMeetingsRouteQuery {
        viewer {
          ...useIsActivitiesEnabled_viewer @relay(mask: false)
          ...IdleMeetings_viewer
        }
      }
    `,
    queryRef
  )
  return <IdleMeetings viewerRef={viewer} />
}

export default IdleMeetingsRoute
