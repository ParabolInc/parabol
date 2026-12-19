import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {Activities_viewer$key} from '~/__generated__/Activities_viewer.graphql'
import MeetingsDashHeader from '../../components/MeetingsDashHeader'
import StartMeetingFAB from '../../components/StartMeetingFAB'
import useAtmosphere from '../../hooks/useAtmosphere'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import useIsNewActivityEnabled from '../../hooks/useIsNewActivityEnabled'
import {Breakpoint} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import {useQueryParameterParser} from '../../utils/useQueryParameterParser'
import ActivitiesEmpty from './ActivitiesEmpty'
import ActivitiesHistoryLink from './ActivitiesHistoryLink'
import EndingSoonSection from './EndingSoonSection'
import getActivitiesNow from './getActivitiesNow'
import NowCardList from './NowCardList'
import NowHeader from './NowHeader'

interface Props {
  viewerRef: Activities_viewer$key
}

const Activities = (props: Props) => {
  const {viewerRef} = props
  const viewer = useFragment(
    graphql`
      fragment Activities_viewer on User {
        preferredName
        teams {
          ...MeetingsDashActiveMeetings @relay(mask: false)
        }
        ...MeetingsDashHeader_viewer
        ...useIsNotificationsEnabled_viewer
        ...useIsNewActivityEnabled_viewer
      }
    `,
    viewerRef
  )
  const isNewActivityEnabled = useIsNewActivityEnabled(viewer)
  const {preferredName, teams} = viewer
  const {viewerId} = useAtmosphere()
  const {teamIds} = useQueryParameterParser(viewerId)
  const {nowCards, endingSoonMeetings, isNowQuiet} = useMemo(
    () => getActivitiesNow({teams, viewerId, teamFilterIds: teamIds}),
    [teams, viewerId, teamIds]
  )
  const isDesktop = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  useDocumentTitle('Activities | Parabol', 'Activities')

  return (
    <div className={cn('mx-auto flex w-full max-w-266 flex-col', isDesktop ? 'pb-16' : 'pb-20')}>
      <h1 className='sr-only'>Activities</h1>
      <MeetingsDashHeader viewerRef={viewer} />
      <NowHeader isNowQuiet={isNowQuiet} />
      {nowCards.length > 0 && <NowCardList nowCards={nowCards} />}
      {nowCards.length === 0 && !isNowQuiet && (
        <ActivitiesEmpty name={preferredName} isTeamFilterSelected={!!teamIds} />
      )}
      {endingSoonMeetings.length > 0 && (
        <EndingSoonSection endingSoonMeetings={endingSoonMeetings} />
      )}
      <ActivitiesHistoryLink viewerRef={viewer} />
      <StartMeetingFAB isNewActivityEnabled={isNewActivityEnabled} />
    </div>
  )
}

export default Activities
