import {Outlet} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {TeamDashMainQuery} from '~/__generated__/TeamDashMainQuery.graphql'
import StartMeetingFAB from '../../../../components/StartMeetingFAB'
import useDocumentTitle from '../../../../hooks/useDocumentTitle'
import useIsNewActivityEnabled from '../../../../hooks/useIsNewActivityEnabled'
import TeamTasksHeaderContainer from '../../containers/TeamTasksHeader/TeamTasksHeaderContainer'
import TeamDrawer from './TeamDrawer'
import {TeamDashMainOutletContext} from './useTeamDashMainOutlet'

interface Props {
  queryRef: PreloadedQuery<TeamDashMainQuery>
}

const TeamDashMain = (props: Props) => {
  const {queryRef} = props
  const data = usePreloadedQuery<TeamDashMainQuery>(
    graphql`
      query TeamDashMainQuery($teamId: ID!) {
        viewer {
          team(teamId: $teamId) {
            name
            ...TeamTasksHeaderContainer_team
            ...TeamDashActivityTab_team
          }
          ...TeamDrawer_viewer
          ...useIsNewActivityEnabled_viewer
        }
      }
    `,
    queryRef
  )

  const {viewer} = data
  const isNewActivityEnabled = useIsNewActivityEnabled(viewer)
  const team = viewer.team!
  const {name: teamName} = team
  useDocumentTitle(`Team Dashboard | ${teamName}`, teamName)
  const teamDashMainOutlet = useMemo(() => ({team}), [team])

  return (
    <div className='flex h-full w-full'>
      <div className='relative flex h-full flex-1 flex-col overflow-auto'>
        <div className='flex w-full justify-start'>
          <TeamTasksHeaderContainer team={team} />
        </div>
        <TeamDashMainOutletContext.Provider value={teamDashMainOutlet}>
          <Outlet />
        </TeamDashMainOutletContext.Provider>
        <StartMeetingFAB className='absolute' isNewActivityEnabled={isNewActivityEnabled} />
      </div>
      <TeamDrawer viewer={viewer} />
    </div>
  )
}
export default TeamDashMain
