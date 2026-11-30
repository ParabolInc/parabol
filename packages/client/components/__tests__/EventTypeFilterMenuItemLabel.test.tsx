import {renderToStaticMarkup} from 'react-dom/server'
import type {TimelineEventEnum} from '../../__generated__/MyDashboardTimelineQuery.graphql'
import {timelineEventTypeMenuLabels} from '../../utils/constants'
import EventTypeFilterMenuItemLabel from '../EventTypeFilterMenuItemLabel'

const eventTypes = Object.keys(timelineEventTypeMenuLabels) as TimelineEventEnum[]

test.each(eventTypes)('the %s event type draws an icon beside its label', (eventType) => {
  const markup = renderToStaticMarkup(<EventTypeFilterMenuItemLabel eventType={eventType} />)
  expect(markup).toContain('<svg')
  expect(markup).toContain(timelineEventTypeMenuLabels[eventType])
})
