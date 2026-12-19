import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingEndedByParabol_meeting$key} from '../../__generated__/MeetingEndedByParabol_meeting.graphql'
import parabolMark from '../../styles/theme/images/brand/mark-color.svg'
import {cn} from '../../ui/cn'
import getEndedByLabel from './getEndedByLabel'

interface Props {
  meeting: MeetingEndedByParabol_meeting$key
  variant: 'short' | 'full'
  className?: string
}

const MeetingEndedByParabol = ({meeting: meetingRef, variant, className}: Props) => {
  const meeting = useFragment(
    graphql`
      fragment MeetingEndedByParabol_meeting on NewMeeting {
        endedAt
        autoEndsAt
      }
    `,
    meetingRef
  )
  const label = getEndedByLabel(meeting, variant)
  if (!label) return null
  return (
    <span className={cn('flex items-start gap-1.5 text-fg-secondary', className)}>
      <img src={parabolMark} alt='' className='mt-px size-4 shrink-0' />
      {label}
    </span>
  )
}

export default MeetingEndedByParabol
