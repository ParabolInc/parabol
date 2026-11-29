import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {MeetingsDashRouteQuery} from '../__generated__/MeetingsDashRouteQuery.graphql'
import useQueryRefLease from '../routing/useQueryRefLease'
import MeetingsDash from './MeetingsDash'
import useDashboardOutlet from './useDashboardOutlet'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/dashboardLayout/meetings')

const MeetingsDashRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  const {viewer} = usePreloadedQuery<MeetingsDashRouteQuery>(
    graphql`
      query MeetingsDashRouteQuery {
        viewer {
          ...MeetingsDash_viewer
        }
      }
    `,
    queryRef
  )
  const dashboard = useDashboardOutlet()
  if (!dashboard) return null
  return <MeetingsDash meetingsDashRef={dashboard.mainRef} viewer={viewer} />
}

export default MeetingsDashRoute
