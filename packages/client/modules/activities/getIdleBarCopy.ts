import type {MeetingTypeEnum} from '~/__generated__/MeetingCard_meeting.graphql'
import plural from '~/utils/plural'

export interface IdleBarCopyInput {
  pickedCount: number
  totalCount: number
  defaultPickCount: number
  isDefault: boolean
  isRetryPicks: boolean
  needsLookMeetingTypes: readonly MeetingTypeEnum[]
}

export interface IdleBarCopy {
  selectedLabel: string
  hint: string
  resetLabel: string
  endLabel: string
}

const getHint = (input: IdleBarCopyInput) => {
  const {defaultPickCount, isDefault, isRetryPicks, needsLookMeetingTypes} = input
  if (isRetryPicks) return 'Picked: the meetings that could not be ended.'
  if (!isDefault) return 'You changed the picks.'
  if (defaultPickCount === 0) {
    return needsLookMeetingTypes.length > 0
      ? 'Nothing is picked for you: the old ones need a look first.'
      : 'Nothing is picked for you: no meeting has been idle a month or more.'
  }
  if (needsLookMeetingTypes.length === 0) return 'Picked for you: everything idle a month or more.'
  if (needsLookMeetingTypes.every((meetingType) => meetingType === 'action')) {
    return 'Picked for you: everything idle a month or more, except a check-in that would clear its team’s agenda.'
  }
  return 'Picked for you: everything idle a month or more, except meetings that would archive their team’s done tasks.'
}

const getIdleBarCopy = (input: IdleBarCopyInput): IdleBarCopy => {
  const {pickedCount, totalCount, defaultPickCount} = input
  return {
    selectedLabel: `${pickedCount} of ${totalCount} picked`,
    hint: getHint(input),
    resetLabel:
      defaultPickCount === 0 ? 'Clear picks' : `Reset to the ${defaultPickCount} picked for you`,
    endLabel:
      pickedCount === 0 ? 'End meetings' : `End ${pickedCount} ${plural(pickedCount, 'meeting')}`
  }
}

export default getIdleBarCopy
