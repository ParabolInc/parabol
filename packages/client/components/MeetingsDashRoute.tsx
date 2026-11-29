import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {usePreloadedQuery} from 'react-relay'
import type {MeetingsDashRouteQuery} from '../__generated__/MeetingsDashRouteQuery.graphql'
import useIsActivitiesEnabled from '../hooks/useIsActivitiesEnabled'
import Activities from '../modules/activities/Activities'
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
          ...useIsActivitiesEnabled_viewer
          ...MeetingsDash_viewer
          ...Activities_viewer
        }
      }
    `,
    queryRef
  )
  const isActivitiesEnabled = useIsActivitiesEnabled(viewer)
  const dashboard = useDashboardOutlet()
  if (!dashboard) return null
  if (isActivitiesEnabled) return <Activities viewerRef={viewer} />
  return <MeetingsDash meetingsDashRef={dashboard.mainRef} viewer={viewer} />
}

export default MeetingsDashRoute
