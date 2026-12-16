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
import type {ProposalPickers} from './useProposalPickers'

interface Props {
  pending: PendingMeeting
  teamRef: PendingMeetingPanel_team$key
  pickers: ProposalPickers
  onRepeatChange: (repeat: MeetingRepeat) => void
  onCancel: () => void
  onScheduled: () => void
}

// Schedule sends what the schedule dialog sends: a series starts at its first date, and anything
// else starts now with its invite set for the slot
const PendingMeetingPanel = (props: Props) => {
  const {pending, teamRef, pickers, onRepeatChange, onCancel, onScheduled} = props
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
  const {type, templateName, teamId, start, notices} = pending
  const gcal = team.viewerTeamMember?.integrations.gcal
  const repeatOptions = getRepeatOptions(type, !!gcal?.cloudProvider)
  // the link's choice when this team can make it, otherwise the type's usual cadence
  const repeat =
    pending.repeat && repeatOptions.includes(pending.repeat)
      ? pending.repeat
      : (repeatOptions[0] ?? 'none')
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
    <div className='flex flex-col gap-3 p-4'>
      <PendingMeetingSummary pending={pending} pickers={pickers} onClose={onCancel} />
      {notices.map((notice) => (
        <p key={notice} className='m-0 text-fg-secondary text-xs'>
          {notice}
        </p>
      ))}
      {repeatOptions.length > 0 && (
        <MeetingRepeatSelect options={repeatOptions} value={repeat} onChange={onRepeatChange} />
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
    </div>
  )
}

export default PendingMeetingPanel
