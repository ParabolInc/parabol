import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {TeamHealthDetailsSidebar_teams$key} from '~/__generated__/TeamHealthDetailsSidebar_teams.graphql'
import {
  KeyboardArrowDown as KeyboardArrowDownIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon
} from '~/ui/icons'
import useMutationProps from '../../hooks/useMutationProps'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Dialog} from '../../ui/Dialog/Dialog'
import {DialogContent} from '../../ui/Dialog/DialogContent'
import {DialogTrigger} from '../../ui/Dialog/DialogTrigger'
import sortByTier from '../../utils/sortByTier'
import {ScheduleDialog} from '../ScheduleDialog'
import StyledLink from '../StyledLink'
import TeamPicker from '../TeamPicker/TeamPicker'
import useStartTeamHealth from './useStartTeamHealth'

interface Props {
  templateId: string
  teamsRef: TeamHealthDetailsSidebar_teams$key
  preferredTeamId: string | null | undefined
}

const TeamHealthDetailsSidebar = (props: Props) => {
  const {templateId, teamsRef, preferredTeamId} = props
  const teams = useFragment(
    graphql`
      fragment TeamHealthDetailsSidebar_teams on Team @relay(plural: true) {
        id
        name
        tier
        ...TeamPicker_teams
        ...ScheduleDialog_team
      }
    `,
    teamsRef
  )

  const [isMinimized, setIsMinimized] = useState(false)
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)
  // ScheduleDialog drives the Google Calendar OAuth flow through the legacy mutationProps shape
  const mutationProps = useMutationProps()

  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(() => {
    const defaultTeam = teams.find((team) => team.id === preferredTeamId) ?? sortByTier(teams)[0]
    return defaultTeam ? [defaultTeam.id] : []
  })
  const [handleStartActivity, submitting] = useStartTeamHealth(templateId, selectedTeamIds, () =>
    setIsScheduleOpen(false)
  )

  // viewer has no teams to run a team health meeting with
  if (teams.length === 0) {
    return (
      <div className='flex w-full flex-col items-center border-hairline border-t border-solid bg-surface-card px-4 pt-2 lg:top-0 lg:right-0 lg:h-full lg:w-96 lg:flex-1 lg:border-l lg:pt-14'>
        <div className='self-center italic'>You have no teams to start a meeting with!</div>
        <StyledLink to='/newteam'>Create a team</StyledLink>
      </div>
    )
  }

  const onToggleTeam = (teamId: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    )
  }

  // the Google Calendar UI in the dialog is scoped to a single team member's integration
  const gcalTeam = teams.find((team) => team.id === selectedTeamIds[0]) ?? teams[0]!

  return (
    <div className='sticky bottom-0 flex w-full flex-col border-hairline border-t border-solid bg-surface-card px-4 pt-2 lg:top-0 lg:right-0 lg:h-screen lg:w-96 lg:border-l lg:pt-14'>
      <div className='grow'>
        <div className='flex items-center justify-between pt-2 font-semibold text-xl lg:pt-0'>
          Settings
          <span
            className='hover:cursor-pointer lg:hidden'
            onClick={() => setIsMinimized(!isMinimized)}
          >
            {isMinimized ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </span>
        </div>

        <div
          className={cn(
            'transition-max-height duration-300 ease-in-out',
            isMinimized
              ? 'max-h-0 opacity-0 lg:max-h-[100vh] lg:opacity-100'
              : 'max-h-[100vh] pb-4 lg:pb-0'
          )}
        >
          <div className='mt-6 flex grow flex-col gap-2'>
            <TeamPicker
              isMultiple
              restrictToOneOrg
              teamsRef={teams}
              selectedTeamIds={selectedTeamIds}
              onToggleTeam={onToggleTeam}
            />
          </div>
        </div>
      </div>

      <div className='z-10 flex h-fit w-full flex-col gap-2 pb-4'>
        <Dialog isOpen={isScheduleOpen} onClose={() => setIsScheduleOpen(false)}>
          <DialogTrigger>
            <Button
              variant='primary'
              size='sm'
              onClick={() => setIsScheduleOpen(true)}
              disabled={submitting || selectedTeamIds.length === 0}
              className='h-14'
            >
              <div className='text-lg'>Start Meeting Series</div>
            </Button>
          </DialogTrigger>
          <DialogContent noClose className='md:max-w-md'>
            <ScheduleDialog
              teamRef={gcalTeam}
              placeholder='Team Health'
              onStartActivity={handleStartActivity}
              onCancel={() => setIsScheduleOpen(false)}
              mutationProps={mutationProps}
              withRecurrence
            />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

export default TeamHealthDetailsSidebar
