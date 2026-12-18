interface Props {
  meetingName: string
  teamName: string
  meetingCount: number
  hasSummaryPage: boolean
}

const MeetingAutoEndedMessage = (props: Props) => {
  const {meetingName, teamName, meetingCount, hasSummaryPage} = props
  const otherCount = meetingCount - 1
  const isPlural = otherCount > 0
  return (
    <>
      Parabol ended <b>{meetingName}</b>
      {isPlural && ` and ${otherCount} other ${otherCount === 1 ? 'meeting' : 'meetings'}`} on{' '}
      {teamName} because nobody had done anything in {isPlural ? 'them' : 'it'}.
      {hasSummaryPage &&
        ` ${isPlural ? 'Their summaries are' : 'Its summary is'} filed under Meeting Summaries.`}
    </>
  )
}

export default MeetingAutoEndedMessage
