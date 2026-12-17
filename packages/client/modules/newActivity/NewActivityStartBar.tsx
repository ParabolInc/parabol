import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivityStartBar_team$key} from '../../__generated__/NewActivityStartBar_team.graphql'
import useStartActivity from '../../components/ActivityLibrary/useStartActivity'
import StartMeetingUpgradeModal from '../../components/StartMeetingUpgradeModal'
import StyledError from '../../components/StyledError'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Spinner} from '../../ui/Spinner/Spinner'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import startBarClassNames from './startBarClassNames'

interface Props {
  type: MeetingTypeEnum
  teamRef: NewActivityStartBar_team$key
  templateId: string | undefined
  teamTemplateId: string | null | undefined
  // Schedule opens the calendar in New Activity, and closes it again
  onSchedule: () => void
  isScheduling: boolean
}

const NewActivityStartBar = (props: Props) => {
  const {type, teamRef, templateId, teamTemplateId, onSchedule, isScheduling} = props
  const team = useFragment(
    graphql`
      fragment NewActivityStartBar_team on Team {
        id
        orgId
      }
    `,
    teamRef
  )
  const start = useStartActivity(type, templateId ?? '', team.id, teamTemplateId)
  const {mutationProps, isStarting, handleStartActivity, upgradeModalState} = start
  const {startLabel} = MEETING_TYPE_INFO[type]
  // a check-in runs without a template
  const canStart = type === 'action' || !!templateId
  return (
    <div className={startBarClassNames.bar}>
      {mutationProps.error && <StyledError>{mutationProps.error.message}</StyledError>}
      <div className={startBarClassNames.buttons}>
        <Button
          variant='outline'
          size='md'
          onClick={onSchedule}
          aria-pressed={isScheduling}
          disabled={isStarting || !canStart}
          className={cn(startBarClassNames.scheduleButton, isScheduling && 'bg-surface-hover')}
        >
          Schedule
        </Button>
        <Button
          variant='primary'
          size='md'
          onClick={() => handleStartActivity()}
          disabled={isStarting || !canStart}
          className={startBarClassNames.startButton}
        >
          {isStarting && <Spinner className='h-4 w-4 text-white' />}
          {isStarting ? 'Starting…' : startLabel}
        </Button>
      </div>
      {upgradeModalState && (
        <StartMeetingUpgradeModal
          isOpen={true}
          isHardBlock={upgradeModalState.isHardBlock}
          teamCount={upgradeModalState.teamCount}
          meetingCount={upgradeModalState.meetingCount}
          orgId={team.orgId}
          onClose={start.closeUpgradeModal}
          onStartAnyway={upgradeModalState.isHardBlock ? undefined : start.handleStartAnyway}
        />
      )}
    </div>
  )
}

export default NewActivityStartBar
