import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import type {MeetingCalendarRouteQuery} from '../../__generated__/MeetingCalendarRouteQuery.graphql'
import useIsNewActivityEnabled from '../../hooks/useIsNewActivityEnabled'
import Redirect from '../../routing/Redirect'
import usePreloadedQueryOnceLoaded from '../../routing/usePreloadedQueryOnceLoaded'
import useQueryRefLease from '../../routing/useQueryRefLease'
import MeetingCalendar from './MeetingCalendar'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/calendar')

const query = graphql`
  query MeetingCalendarRouteQuery($templateId: ID!, $hasTemplate: Boolean!) {
    viewer {
      ...useIsNewActivityEnabled_viewer
      ...MeetingCalendar_viewer
      proposedTemplate: activity(activityId: $templateId) @include(if: $hasTemplate) {
        id
        name
        type
      }
    }
  }
`

// The grid draws before the query answers; only an answer that the flag is off sends the viewer away
const MeetingCalendarRoute = () => {
  const {queryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  const data = usePreloadedQueryOnceLoaded<MeetingCalendarRouteQuery>(query, queryRef)
  const viewer = data?.viewer ?? null
  const isEnabled = useIsNewActivityEnabled(viewer)
  if (viewer && !isEnabled) return <Redirect to='/activity-library' replace />
  return <MeetingCalendar viewerRef={viewer} proposedTemplate={viewer?.proposedTemplate ?? null} />
}

export default MeetingCalendarRoute
