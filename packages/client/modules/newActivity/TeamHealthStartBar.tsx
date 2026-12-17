import useStartTeamHealth from '../../components/ActivityLibrary/useStartTeamHealth'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Spinner} from '../../ui/Spinner/Spinner'
import startBarClassNames from './startBarClassNames'

interface Props {
  teamIds: string[]
  templateId: string
  // Schedule opens the calendar in New Activity, and closes it again
  onSchedule: () => void
  isScheduling: boolean
}

const TeamHealthStartBar = (props: Props) => {
  const {teamIds, templateId, onSchedule, isScheduling} = props
  const [startTeamHealth, submitting] = useStartTeamHealth(templateId, teamIds)
  const isDisabled = submitting || teamIds.length === 0
  return (
    <div className={startBarClassNames.bar}>
      <div className={startBarClassNames.buttons}>
        <Button
          variant='outline'
          size='md'
          onClick={onSchedule}
          aria-pressed={isScheduling}
          disabled={isDisabled}
          className={cn(startBarClassNames.scheduleButton, isScheduling && 'bg-surface-hover')}
        >
          Schedule
        </Button>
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
