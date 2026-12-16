import graphql from 'babel-plugin-relay/macro'
import type {ComponentProps} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingCalendarAside_teams$key} from '../../__generated__/MeetingCalendarAside_teams.graphql'
import MeetingCalendarBusyNudge from './MeetingCalendarBusyNudge'
import MeetingCalendarSeriesList from './MeetingCalendarSeriesList'
import MeetingCalendarTeams from './MeetingCalendarTeams'

interface Props {
  teamsRef: MeetingCalendarAside_teams$key
  visibleTeams: ComponentProps<typeof MeetingCalendarSeriesList>['teams']
  hiddenTeamIds: ReadonlySet<string>
  onHiddenTeamIdsChange: (hiddenTeamIds: ReadonlySet<string>) => void
  isBusyShown: boolean
  onBusyShownChange: (isBusyShown: boolean) => void
}

const MeetingCalendarAside = (props: Props) => {
  const {teamsRef, visibleTeams, hiddenTeamIds, onHiddenTeamIdsChange} = props
  const {isBusyShown, onBusyShownChange} = props
  const teams = useFragment(
    graphql`
      fragment MeetingCalendarAside_teams on Team @relay(plural: true) {
        id
        name
        organization {
          id
          name
        }
        viewerTeamMember {
          integrations {
            gcal {
              auth {
                id
              }
              cloudProvider {
                id
                clientId
              }
            }
          }
        }
      }
    `,
    teamsRef
  )
  const toggleTeam = (teamId: string) => {
    const next = new Set(hiddenTeamIds)
    if (next.has(teamId)) next.delete(teamId)
    else next.add(teamId)
    onHiddenTeamIdsChange(next)
  }
  // Google Calendar is connected per team, and any connection is the viewer's own calendar
  const gcalTeam =
    teams.find(({viewerTeamMember}) => viewerTeamMember?.integrations.gcal?.auth) ??
    teams.find(({viewerTeamMember}) => viewerTeamMember?.integrations.gcal?.cloudProvider)
  const gcal = gcalTeam?.viewerTeamMember?.integrations.gcal
  return (
    <aside className='hidden w-72 shrink-0 flex-col gap-6 overflow-y-auto border-hairline border-r p-4 xl:flex'>
      <MeetingCalendarTeams teams={teams} hiddenTeamIds={hiddenTeamIds} onToggleTeam={toggleTeam} />
      <MeetingCalendarSeriesList teams={visibleTeams} />
      <MeetingCalendarBusyNudge
        gcal={
          gcalTeam && gcal?.cloudProvider
            ? {teamId: gcalTeam.id, cloudProvider: gcal.cloudProvider, isConnected: !!gcal.auth}
            : null
        }
        isShown={isBusyShown}
        onShow={() => onBusyShownChange(true)}
        onHide={() => onBusyShownChange(false)}
      />
    </aside>
  )
}

export default MeetingCalendarAside
