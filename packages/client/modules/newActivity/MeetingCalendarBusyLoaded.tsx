import graphql from 'babel-plugin-relay/macro'
import type {ReactNode} from 'react'
import type {PreloadedQuery} from 'react-relay'
import type {MeetingCalendarBusyLoadedQuery} from '../../__generated__/MeetingCalendarBusyLoadedQuery.graphql'
import usePreloadedQueryOnceLoaded from '../../routing/usePreloadedQueryOnceLoaded'
import {type BusyTime, toBusyTimes} from './calendarBusyTime'

const query = graphql`
  query MeetingCalendarBusyLoadedQuery($teamId: ID!, $startDate: DateTime!, $endDate: DateTime!) {
    viewer {
      team(teamId: $teamId) {
        viewerTeamMember {
          integrations {
            gcal {
              events(startDate: $startDate, endDate: $endDate) {
                summary
                startDate
                endDate
              }
            }
          }
        }
      }
    }
  }
`

interface Props {
  queryRef: PreloadedQuery<MeetingCalendarBusyLoadedQuery>
  children: (busyTimes: readonly BusyTime[]) => ReactNode
}

const MeetingCalendarBusyLoaded = ({queryRef, children}: Props) => {
  const data = usePreloadedQueryOnceLoaded<MeetingCalendarBusyLoadedQuery>(query, queryRef)
  const events = data?.viewer.team?.viewerTeamMember?.integrations.gcal?.events ?? []
  return <>{children(toBusyTimes(events))}</>
}

export default MeetingCalendarBusyLoaded
