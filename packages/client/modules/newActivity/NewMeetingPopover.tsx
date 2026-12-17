import graphql from 'babel-plugin-relay/macro'
import dayjs from 'dayjs'
import {useContext, useState} from 'react'
import {useFragment} from 'react-relay'
import type {NewMeetingPopover_team$key} from '../../__generated__/NewMeetingPopover_team.graphql'
import StartMeetingUpgradeModal from '../../components/StartMeetingUpgradeModal'
import StyledError from '../../components/StyledError'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {Close} from '../../ui/icons'
import CalendarInlineSelect from './CalendarInlineSelect'
import MeetingCalendarContext from './MeetingCalendarContext'
import MeetingSlotPicker from './MeetingSlotPicker'
import {PENDING_MEETING_MINUTES} from './meetingCalendarDays'
import {CALENDAR_ROW_LEADING} from './meetingCalendarLayout'
import type {MeetingPickers} from './meetingPickers'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import NewMeetingRepeatRow from './NewMeetingRepeatRow'
import PendingMeetingInvite from './PendingMeetingInvite'
import {
  buildMeetingInvite,
  buildMeetingRRule,
  canSchedule,
  describeSchedule,
  type MeetingRecurrence,
  type PendingMeeting
} from './pendingMeeting'
import SeriesPeopleRow from './SeriesPeopleRow'
import usePendingMeetingStart from './usePendingMeetingStart'

interface Props {
  pending: PendingMeeting
  teamRef: NewMeetingPopover_team$key
  pickers: MeetingPickers
  onRecurrenceChange: (recurrence: MeetingRecurrence) => void
  onCancel: () => void
  onScheduled: () => void
}

const MORE_TEMPLATES = '__moreTemplates'
const labelClassName = cn('text-fg-muted text-xs', CALENDAR_ROW_LEADING)

// a meeting being placed, laid out as a series' popover is, so the two read the same
const NewMeetingPopover = (props: Props) => {
  const {pending, teamRef, pickers, onRecurrenceChange, onCancel, onScheduled} = props
  const {onSeriesAction, isAgenda, pickSlot} = useContext(MeetingCalendarContext)
  const team = useFragment(
    graphql`
      fragment NewMeetingPopover_team on Team {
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
        ...SeriesPeopleRow_team
      }
    `,
    teamRef
  )
  const {type, templateId, templateName, teamId, healthTeamIds, start, recurrence} = pending
  const gcal = team.viewerTeamMember?.integrations.gcal
  const canInvite = !!gcal?.cloudProvider
  const [isInviting, setIsInviting] = useState(!!gcal?.auth)
  const {
    start: startMeeting,
    isStarting,
    startActivity
  } = usePendingMeetingStart(pending, onScheduled)
  const {mutationProps, upgradeModalState} = startActivity
  const isSeveralTeams = type === 'teamHealth' && healthTeamIds.length > 1
  const end = start.add(PENDING_MEETING_MINUTES, 'minute')
  const schedule = () => {
    const invitees = team.teamMembers.filter(({isSelf}) => !isSelf).map(({user}) => user.email)
    const gcalInput = isInviting ? buildMeetingInvite(start, invitees) : undefined
    const rrule = buildMeetingRRule(recurrence, start)
    startMeeting(templateName ?? MEETING_TYPE_INFO[type].placeholder, rrule, gcalInput)
  }
  return (
    <div className={cn('flex max-w-full flex-col gap-3 p-4', isAgenda ? 'w-full' : 'w-90')}>
      <div className='flex items-start gap-3'>
        <span
          className={cn('mt-1.5 size-3.5 shrink-0 rounded-sm', MEETING_TYPE_INFO[type].solid)}
        />
        <span className='min-w-0 flex-1'>
          <CalendarInlineSelect
            label='Meeting type'
            value={type}
            options={pickers.typeOptions.map((option) => ({
              value: option,
              label: MEETING_TYPE_INFO[option].name
            }))}
            onChange={(value) => {
              const nextType = pickers.typeOptions.find((option) => option === value)
              if (nextType) pickers.onTypeChange(nextType)
            }}
            textClassName='font-semibold text-lg leading-6'
          />
        </span>
        <button
          type='button'
          aria-label='Cancel'
          onClick={onCancel}
          className='-mt-1 -mr-1 flex pointer-coarse:size-11 size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'
        >
          <Close className='text-lg' />
        </button>
      </div>
      <div className='grid grid-cols-[64px_minmax(0,1fr)] gap-x-3 border-hairline border-t pt-2 text-sm'>
        <span className={labelClassName}>When</span>
        {isAgenda && pickSlot ? (
          <MeetingSlotPicker start={start} now={dayjs()} onChange={pickSlot} />
        ) : (
          <span className='flex flex-col'>
            <span className={CALENDAR_ROW_LEADING}>
              {start.format('ddd, MMM D')} · {start.format('h:mm')} – {end.format('h:mm A')}
            </span>
            <span className='text-fg-secondary text-xs'>Click another time to move it.</span>
          </span>
        )}
        <span className={labelClassName}>Repeats</span>
        <NewMeetingRepeatRow
          type={type}
          recurrence={recurrence}
          start={start}
          canInvite={canInvite}
          onChange={onRecurrenceChange}
        />
        {templateId && pickers.templateOptions.length > 0 && (
          <>
            <span className={labelClassName}>Template</span>
            <span className={CALENDAR_ROW_LEADING}>
              <CalendarInlineSelect
                label='Template'
                value={templateId}
                options={[
                  ...pickers.templateOptions,
                  {value: MORE_TEMPLATES, label: 'More templates…'}
                ]}
                onChange={(value) =>
                  value === MORE_TEMPLATES
                    ? pickers.onBrowseTemplates()
                    : pickers.onTemplateChange(value)
                }
              />
            </span>
          </>
        )}
        <span className={labelClassName}>Team</span>
        <span className={CALENDAR_ROW_LEADING}>
          {isSeveralTeams ? (
            `${healthTeamIds.length} teams`
          ) : (
            <CalendarInlineSelect
              label='Team'
              value={teamId}
              options={pickers.teamOptions}
              onChange={pickers.onTeamChange}
            />
          )}
        </span>
        <span className={labelClassName}>People</span>
        <span className='flex flex-col gap-2 py-0.5'>
          <SeriesPeopleRow
            teamRef={team}
            onInvite={() => onSeriesAction({kind: 'invite', teamId})}
          />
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
        </span>
      </div>
      {(recurrence.interval === 0 || !canSchedule(type, canInvite)) && (
        <p className='m-0 text-sm'>
          {canSchedule(type, canInvite)
            ? describeSchedule(recurrence, isInviting, start)
            : `${MEETING_TYPE_INFO[type].name} doesn’t repeat, so it’s scheduled by its Google Calendar invite, and ${team.name}’s organization has no Google Calendar set up.`}
        </p>
      )}
      {mutationProps.error && <StyledError>{mutationProps.error.message}</StyledError>}
      <div className='flex justify-end gap-2 border-hairline border-t pt-3'>
        <Button variant='outline' size='md' onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant='primary'
          size='md'
          onClick={schedule}
          disabled={
            isStarting ||
            !canSchedule(type, canInvite) ||
            (recurrence.interval === 0 && !isInviting)
          }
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

export default NewMeetingPopover
