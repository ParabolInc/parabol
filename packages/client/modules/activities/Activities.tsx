import {Link} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {Activities_viewer$key} from '~/__generated__/Activities_viewer.graphql'
import MeetingsDashHeader from '../../components/MeetingsDashHeader'
import StartMeetingFAB from '../../components/StartMeetingFAB'
import useAtmosphere from '../../hooks/useAtmosphere'
import useBreakpoint from '../../hooks/useBreakpoint'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import {Breakpoint} from '../../types/constEnums'
import {cn} from '../../ui/cn'
import {useQueryParameterParser} from '../../utils/useQueryParameterParser'
import ActivitiesEmpty from './ActivitiesEmpty'
import getIdleMeetings from './getIdleMeetings'
import getNowCards from './getNowCards'
import IdleMeetingsLink from './IdleMeetingsLink'
import NowCardList from './NowCardList'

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
      }
    `,
    viewerRef
  )
  const {preferredName, teams} = viewer
  const {viewerId} = useAtmosphere()
  const {teamIds} = useQueryParameterParser(viewerId)
  const {nowCards, idleMeetingCount} = useMemo(() => {
    const idleMeetingIds = new Set(getIdleMeetings(teams, Date.now()).map(({id}) => id))
    return {
      nowCards: getNowCards({
        teams,
        viewerId,
        teamFilterIds: teamIds,
        isIdle: ({id}) => idleMeetingIds.has(id)
      }),
      idleMeetingCount: idleMeetingIds.size
    }
  }, [teams, viewerId, teamIds])
  const isNowQuiet = nowCards.length === 0 && idleMeetingCount > 0 && !teamIds
  const isDesktop = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  useDocumentTitle('Activities | Parabol', 'Activities')

  return (
    <div className={cn('mx-auto flex w-full max-w-266 flex-col', isDesktop ? 'pb-16' : 'pb-20')}>
      <h1 className='sr-only'>Activities</h1>
      <MeetingsDashHeader viewerRef={viewer} />
      <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-4'>
        <h2 className='m-0 font-semibold text-[13px] text-fg-secondary uppercase leading-5 tracking-[.04em]'>
          Now
        </h2>
        <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          {isNowQuiet && (
            <span className='text-fg-secondary text-sm leading-5'>
              Nothing is happening right now.
            </span>
          )}
          <IdleMeetingsLink idleMeetingCount={idleMeetingCount} />
        </div>
      </div>
      {nowCards.length > 0 ? (
        <NowCardList nowCards={nowCards} />
      ) : (
        !isNowQuiet && <ActivitiesEmpty name={preferredName} isTeamFilterSelected={!!teamIds} />
      )}
      <p className='m-0 px-5 pt-1 text-fg-muted text-sm leading-5'>
        {'Looking for a past meeting? It is in '}
        <Link to='/me' className='font-semibold text-accent-strong underline'>
          History
        </Link>
        {'.'}
      </p>
      <StartMeetingFAB />
    </div>
  )
}

export default Activities
