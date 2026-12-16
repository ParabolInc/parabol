import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {TeamHealthStartBar_teams$key} from '../../__generated__/TeamHealthStartBar_teams.graphql'
import useStartTeamHealth from '../../components/ActivityLibrary/useStartTeamHealth'
import {ScheduleDialog} from '../../components/ScheduleDialog'
import useMutationProps from '../../hooks/useMutationProps'
import {Button} from '../../ui/Button/Button'
import {Dialog} from '../../ui/Dialog/Dialog'
import {DialogContent} from '../../ui/Dialog/DialogContent'
import {DialogTrigger} from '../../ui/Dialog/DialogTrigger'
import {Spinner} from '../../ui/Spinner/Spinner'
import startBarClassNames from './startBarClassNames'

interface Props {
  teamsRef: TeamHealthStartBar_teams$key
  teamIds: string[]
  templateId: string
  // from xl, Schedule opens the calendar instead of the dialog
  onSchedule: (() => void) | undefined
}

const TeamHealthStartBar = (props: Props) => {
  const {teamsRef, teamIds, templateId, onSchedule} = props
  const teams = useFragment(
    graphql`
      fragment TeamHealthStartBar_teams on Team @relay(plural: true) {
        id
        ...ScheduleDialog_team
      }
    `,
    teamsRef
  )
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)
  // ScheduleDialog drives the Google Calendar OAuth flow through the legacy mutationProps shape
  const mutationProps = useMutationProps()
  const [startTeamHealth, submitting] = useStartTeamHealth(templateId, teamIds, () =>
    setIsScheduleOpen(false)
  )
  // the Google Calendar UI in the dialog is scoped to a single team member's integration
  const gcalTeam = teams.find(({id}) => id === teamIds[0]) ?? teams[0]
  const isDisabled = submitting || teamIds.length === 0
  return (
    <div className={startBarClassNames.bar}>
      <div className={startBarClassNames.buttons}>
        <Dialog isOpen={isScheduleOpen} onClose={() => setIsScheduleOpen(false)}>
          <DialogTrigger>
            <Button
              variant='outline'
              size='md'
              onClick={() => (onSchedule ? onSchedule() : setIsScheduleOpen(true))}
              disabled={isDisabled}
              className={startBarClassNames.scheduleButton}
            >
              Schedule
            </Button>
          </DialogTrigger>
          <DialogContent noClose className='md:max-w-md'>
            {gcalTeam && (
              <ScheduleDialog
                teamRef={gcalTeam}
                placeholder='Team Health'
                onStartActivity={startTeamHealth}
                onCancel={() => setIsScheduleOpen(false)}
                mutationProps={mutationProps}
                withRecurrence
              />
            )}
          </DialogContent>
        </Dialog>
        <Button
          variant='primary'
          size='md'
          onClick={() => startTeamHealth()}
          disabled={isDisabled}
          className={startBarClassNames.startButton}
        >
          {submitting && <Spinner className='h-4 w-4 text-white' />}
          {submitting ? 'Starting…' : 'Start Team Health'}
        </Button>
      </div>
    </div>
  )
}

export default TeamHealthStartBar
