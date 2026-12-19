import dayjs from 'dayjs'

interface Props {
  meetingName: string
  teamName: string
  meetingCount: number
  autoEndsAt?: string | null
}

const MeetingEndingSoonMessage = (props: Props) => {
  const {meetingName, teamName, meetingCount, autoEndsAt} = props
  const otherCount = meetingCount - 1
  const otherMeetings = `${otherCount} other ${otherCount === 1 ? 'meeting' : 'meetings'}`
  if (!autoEndsAt) {
    return (
      <>
        <b>{meetingName}</b> had activity, so it will stay open.
        {otherCount > 0 && ` The ${otherMeetings} in this notice may still end.`}
      </>
    )
  }
  const endDate = dayjs(autoEndsAt).format('MMM D, YYYY')
  const pronoun = otherCount > 0 ? 'them' : 'it'
  return (
    <>
      <b>{meetingName}</b>{' '}
      {otherCount > 0 ? `and ${otherMeetings} on ${teamName} will` : `on ${teamName} will`} end on{' '}
      {endDate} unless someone does something in {pronoun}. Opening {pronoun} isn’t enough.
    </>
  )
}

export default MeetingEndingSoonMessage
