import * as Popover from '@radix-ui/react-popover'
import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingCalendarFilters_teams$key} from '../../__generated__/MeetingCalendarFilters_teams.graphql'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {KeyboardArrowDown} from '../../ui/icons'
import MeetingCalendarBusyNudge from './MeetingCalendarBusyNudge'
import MeetingCalendarTeams from './MeetingCalendarTeams'
import {CALENDAR_POPOVER_CLASS} from './meetingCalendarLayout'

interface Props {
  teamsRef: MeetingCalendarFilters_teams$key
  hiddenTeamIds: ReadonlySet<string>
  onHiddenTeamIdsChange: (hiddenTeamIds: ReadonlySet<string>) => void
  // a list of days has nowhere to draw busy times
  showsBusyTimes: boolean
  isBusyShown: boolean
  onBusyShownChange: (isBusyShown: boolean) => void
}

const menuClassName = cn(CALENDAR_POPOVER_CLASS, 'w-72 p-4')

// Which teams show, and the viewer's own busy times. They sit in the toolbar so the grid keeps
// its width wherever the calendar is placed
const MeetingCalendarFilters = (props: Props) => {
  const {teamsRef, hiddenTeamIds, onHiddenTeamIdsChange, isBusyShown, onBusyShownChange} = props
  const {showsBusyTimes} = props
  const teams = useFragment(
    graphql`
      fragment MeetingCalendarFilters_teams on Team @relay(plural: true) {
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
    const nextHidden = new Set(hiddenTeamIds)
    if (nextHidden.has(teamId)) nextHidden.delete(teamId)
    else nextHidden.add(teamId)
    onHiddenTeamIdsChange(nextHidden)
  }
  // Google Calendar is connected per team, and any connection is the viewer's own calendar
  const gcalTeam =
    teams.find(({viewerTeamMember}) => viewerTeamMember?.integrations.gcal?.auth) ??
    teams.find(({viewerTeamMember}) => viewerTeamMember?.integrations.gcal?.cloudProvider)
  const gcal = gcalTeam?.viewerTeamMember?.integrations.gcal
  const shownCount = teams.length - teams.filter(({id}) => hiddenTeamIds.has(id)).length
  return (
    <>
      {teams.length > 1 && (
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button variant='flat' size='sm' className='gap-1 text-fg-secondary'>
              {shownCount === teams.length ? 'All teams' : `${shownCount} of ${teams.length} teams`}
              <KeyboardArrowDown className='size-4' />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align='end'
              sideOffset={4}
              collisionPadding={16}
              className={menuClassName}
            >
              <MeetingCalendarTeams
                teams={teams}
                hiddenTeamIds={hiddenTeamIds}
                onToggleTeam={toggleTeam}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      {showsBusyTimes && gcalTeam && gcal?.cloudProvider && (
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button variant='flat' size='sm' className='gap-1.5 text-fg-secondary'>
              {gcal.auth && isBusyShown && (
                <span className='size-3 rounded-sm border border-hairline-strong bg-surface-well' />
              )}
              Busy times
              <KeyboardArrowDown className='size-4' />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align='end'
              sideOffset={4}
              collisionPadding={16}
              className={menuClassName}
            >
              <MeetingCalendarBusyNudge
                gcal={{
                  teamId: gcalTeam.id,
                  cloudProvider: gcal.cloudProvider,
                  isConnected: !!gcal.auth
                }}
                isShown={isBusyShown}
                onShow={() => onBusyShownChange(true)}
                onHide={() => onBusyShownChange(false)}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </>
  )
}

export default MeetingCalendarFilters
