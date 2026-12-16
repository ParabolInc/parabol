import {cn} from '../../ui/cn'
import {Close} from '../../ui/icons'
import CalendarInlineSelect from './CalendarInlineSelect'
import {PENDING_MEETING_MINUTES} from './meetingCalendarDays'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import type {PendingMeeting} from './pendingMeeting'
import type {ProposalPickers} from './useProposalPickers'

interface Props {
  pending: PendingMeeting
  pickers: ProposalPickers
  onClose: () => void
}

const MORE_TEMPLATES = '__moreTemplates'

const PendingMeetingSummary = ({pending, pickers, onClose}: Props) => {
  const {type, templateId, healthTeamIds, teamId, start} = pending
  const {typeOptions, templateOptions, teamOptions} = pickers
  const end = start.add(PENDING_MEETING_MINUTES, 'minute')
  const isSeveralTeams = type === 'teamHealth' && healthTeamIds.length > 1
  return (
    <div className='flex items-start gap-3'>
      <span className={cn('mt-1.5 size-3.5 shrink-0 rounded-sm', MEETING_TYPE_INFO[type].solid)} />
      <div className='flex min-w-0 flex-1 flex-col items-start gap-0.5'>
        <CalendarInlineSelect
          label='Meeting type'
          value={type}
          options={typeOptions.map((option) => ({
            value: option,
            label: MEETING_TYPE_INFO[option].name
          }))}
          onChange={(value) => {
            const nextType = typeOptions.find((option) => option === value)
            if (nextType) pickers.onTypeChange(nextType)
          }}
          textClassName='font-semibold text-base'
        />
        <span className='flex min-w-0 max-w-full items-center gap-1.5 text-fg-secondary text-sm'>
          {templateId && (
            <CalendarInlineSelect
              label='Template'
              value={templateId}
              options={[...templateOptions, {value: MORE_TEMPLATES, label: 'More templates…'}]}
              onChange={(value) =>
                value === MORE_TEMPLATES
                  ? pickers.onBrowseTemplates()
                  : pickers.onTemplateChange(value)
              }
            />
          )}
          {templateId && <span aria-hidden='true'>·</span>}
          {isSeveralTeams ? (
            <span>{healthTeamIds.length} teams</span>
          ) : (
            <CalendarInlineSelect
              label='Team'
              value={teamId}
              options={teamOptions}
              onChange={pickers.onTeamChange}
            />
          )}
        </span>
        <span className='text-sm'>
          {start.format('ddd, MMM D')} · {start.format('h:mm')} – {end.format('h:mm A')}
        </span>
        <span className='text-fg-secondary text-xs'>Click another time to move it.</span>
      </div>
      <button
        type='button'
        aria-label='Cancel'
        onClick={onClose}
        className='-mt-1 -mr-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-fg-secondary hover:bg-surface-hover'
      >
        <Close className='text-lg' />
      </button>
    </div>
  )
}

export default PendingMeetingSummary
