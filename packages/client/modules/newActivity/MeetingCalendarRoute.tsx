import {getRouteApi} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import type {MeetingCalendarRouteQuery} from '../../__generated__/MeetingCalendarRouteQuery.graphql'
import type {MeetingCalendarRouteTemplateQuery} from '../../__generated__/MeetingCalendarRouteTemplateQuery.graphql'
import useIsNewActivityEnabled from '../../hooks/useIsNewActivityEnabled'
import Redirect from '../../routing/Redirect'
import usePreloadedQueryOnceLoaded from '../../routing/usePreloadedQueryOnceLoaded'
import useQueryRefLease from '../../routing/useQueryRefLease'
import MeetingCalendar from './MeetingCalendar'

const routeApi = getRouteApi('/tipTapLayout/privateLayout/calendar')

const query = graphql`
  query MeetingCalendarRouteQuery {
    viewer {
      ...useIsNewActivityEnabled_viewer
      ...MeetingCalendar_viewer
    }
  }
`

const templateQuery = graphql`
  query MeetingCalendarRouteTemplateQuery($templateId: ID!) {
    viewer {
      activity(activityId: $templateId) {
        id
        name
        type
      }
    }
  }
`

// The grid draws before the query answers; only an answer that the flag is off sends the viewer away.
// A reference that replaces the last one, as after a schedule, leaves the last answer up until it answers
const MeetingCalendarRoute = () => {
  const {queryRef, templateQueryRef} = routeApi.useLoaderData()
  useQueryRefLease(queryRef)
  useQueryRefLease(templateQueryRef)
  const data = usePreloadedQueryOnceLoaded<MeetingCalendarRouteQuery>(query, queryRef)
  const templateData = usePreloadedQueryOnceLoaded<MeetingCalendarRouteTemplateQuery>(
    templateQuery,
    templateQueryRef
  )
  const [lastViewer, setLastViewer] = useState(data?.viewer ?? null)
  if (data && data.viewer !== lastViewer) setLastViewer(data.viewer)
  const viewer = data?.viewer ?? lastViewer
  const isEnabled = useIsNewActivityEnabled(viewer)
  if (viewer && !isEnabled) return <Redirect to='/activity-library' replace />
  // undefined until the template a link names has loaded, so the meeting isn't resolved without it
  const proposedTemplate = !templateQueryRef
    ? null
    : templateData
      ? (templateData.viewer.activity ?? null)
      : undefined
  return <MeetingCalendar viewerRef={viewer} proposedTemplate={proposedTemplate} />
}

export default MeetingCalendarRoute
