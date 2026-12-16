import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {PendingMeetingPanel_team$key} from '../../__generated__/PendingMeetingPanel_team.graphql'
import StartMeetingUpgradeModal from '../../components/StartMeetingUpgradeModal'
import StyledError from '../../components/StyledError'
import {Button} from '../../ui/Button/Button'
import MeetingRepeatSelect from './MeetingRepeatSelect'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import PendingMeetingInvite from './PendingMeetingInvite'
import PendingMeetingSummary from './PendingMeetingSummary'
import {
  buildMeetingInvite,
  buildMeetingRRule,
  describeSchedule,
  getRepeatOptions,
  type MeetingRepeat,
  type PendingMeeting
} from './pendingMeeting'
import usePendingMeetingStart from './usePendingMeetingStart'

interface Props {
  pending: PendingMeeting
  teamRef: PendingMeetingPanel_team$key
  onCancel: () => void
  onScheduled: () => void
}

// Schedule sends what the schedule dialog sends: a series starts at its first date, and anything
// else starts now with its invite set for the slot
const PendingMeetingPanel = ({pending, teamRef, onCancel, onScheduled}: Props) => {
  const team = useFragment(
    graphql`
      fragment PendingMeetingPanel_team on Team {
        name
        orgId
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
        teamMembers {
          isSelf
          user {
            email
          }
        }
      }
    `,
    teamRef
  )
  const {type, templateName, teamId, start} = pending
  const gcal = team.viewerTeamMember?.integrations.gcal
  const repeatOptions = getRepeatOptions(type, !!gcal?.cloudProvider)
  const [repeat, setRepeat] = useState<MeetingRepeat>(repeatOptions[0] ?? 'none')
  const [isInviting, setIsInviting] = useState(!!gcal?.auth)
  const {
    start: startMeeting,
    isStarting,
    startActivity
  } = usePendingMeetingStart(pending, onScheduled)
  const {mutationProps, upgradeModalState} = startActivity
  const schedule = () => {
    const invitees = team.teamMembers.filter(({isSelf}) => !isSelf).map(({user}) => user.email)
    const gcalInput = isInviting ? buildMeetingInvite(start, invitees) : undefined
    const rrule = repeat === 'none' ? undefined : buildMeetingRRule(repeat, start)
    startMeeting(templateName ?? MEETING_TYPE_INFO[type].placeholder, rrule, gcalInput)
  }
  return (
    <section
      aria-label={`Schedule a ${MEETING_TYPE_INFO[type].name}`}
      className='flex flex-col gap-3 rounded-lg border border-hairline bg-surface-raised p-3'
    >
      <PendingMeetingSummary pending={pending} teamName={team.name} />
      {repeatOptions.length > 0 && (
        <MeetingRepeatSelect options={repeatOptions} value={repeat} onChange={setRepeat} />
      )}
      {gcal?.cloudProvider && (
        <PendingMeetingInvite
          teamId={teamId}
          teamName={team.name}
          cloudProvider={gcal.cloudProvider}
          isConnected={!!gcal.auth}
          isChecked={isInviting}
          onChange={setIsInviting}
          mutationProps={mutationProps}
        />
      )}
      <p className='m-0 text-sm'>{describeSchedule(repeat, isInviting, start)}</p>
      {mutationProps.error && <StyledError>{mutationProps.error.message}</StyledError>}
      <div className='flex justify-end gap-2'>
        <Button variant='outline' size='md' onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant='primary'
          size='md'
          onClick={schedule}
          disabled={isStarting || (repeat === 'none' && !isInviting)}
        >
          Schedule
        </Button>
      </div>
      {upgradeModalState && (
        <StartMeetingUpgradeModal
          isOpen={true}
          isHardBlock={upgradeModalState.isHardBlock}
          teamCount={upgradeModalState.teamCount}
          meetingCount={upgradeModalState.meetingCount}
          orgId={team.orgId}
          onClose={startActivity.closeUpgradeModal}
          onStartAnyway={
            upgradeModalState.isHardBlock ? undefined : startActivity.handleStartAnyway
          }
        />
      )}
    </section>
  )
}

export default PendingMeetingPanel
