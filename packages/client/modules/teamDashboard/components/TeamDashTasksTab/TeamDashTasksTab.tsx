import {useNavigate} from '@tanstack/react-router'
import graphql from 'babel-plugin-relay/macro'
import {Suspense} from 'react'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {TeamDashTasksTabQuery} from '~/__generated__/TeamDashTasksTabQuery.graphql'
import DashFilterToggle from '~/components/DashFilterToggle/DashFilterToggle'
import DashSectionHeader from '../../../../components/Dashboard/DashSectionHeader'
import DashNavControl from '../../../../components/DashNavControl/DashNavControl'
import {Menu} from '../../../../ui/Menu/Menu'
import lazyPreload from '../../../../utils/lazyPreload'
import TeamColumnsContainer from '../../containers/TeamColumns/TeamColumnsContainer'

const TeamDashTeamMemberMenu = lazyPreload(
  () =>
    import(
      /* webpackChunkName: 'TeamDashTeamMemberMenu' */
      '../../../../components/TeamDashTeamMemberMenu'
    )
)

interface Props {
  queryRef: PreloadedQuery<TeamDashTasksTabQuery>
}

const TeamDashTasksTab = (props: Props) => {
  const {queryRef} = props
  const {viewer} = usePreloadedQuery<TeamDashTasksTabQuery>(
    graphql`
      query TeamDashTasksTabQuery($teamId: ID!) {
        viewer {
          team(teamId: $teamId) {
            ...TeamDashTeamMemberMenu_team
            id
            name
            teamMemberFilter {
              user {
                preferredName
              }
            }
            teamMembers(sortBy: "preferredName") {
              id
            }
          }
          ...TeamColumnsContainer_viewer
        }
      }
    `,
    queryRef
  )

  const navigate = useNavigate()
  const team = viewer.team!
  const {id: teamId, teamMembers, teamMemberFilter} = team

  const teamMemberFilterName =
    (teamMemberFilter && teamMemberFilter.user.preferredName) || 'All team members'
  return (
    <div className='flex h-full w-full'>
      <div className='relative flex h-full flex-1 flex-col overflow-auto'>
        <DashSectionHeader className='flex-row justify-between'>
          {/* Filter by Owner */}
          <div>
            {teamMembers.length > 1 && (
              <Menu
                trigger={
                  <DashFilterToggle
                    label='Team Member'
                    onMouseEnter={TeamDashTeamMemberMenu.preload}
                    value={teamMemberFilterName}
                  />
                }
              >
                <Suspense fallback={null}>
                  <TeamDashTeamMemberMenu team={team} />
                </Suspense>
              </Menu>
            )}
          </div>
          {/* Archive Link */}
          <DashNavControl
            icon='archive'
            label='Archived Tasks'
            onClick={() => navigate({to: '/team/$teamId/archive', params: {teamId}})}
          />
        </DashSectionHeader>
        <div className='m-0 flex h-full min-h-0 w-full flex-1'>
          <TeamColumnsContainer viewer={viewer} />
        </div>
      </div>
    </div>
  )
}
export default TeamDashTasksTab
