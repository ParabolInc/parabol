import generateUID from '../../../generateUID'

type IdleMeetingNotificationType = 'MEETING_ENDING_SOON' | 'MEETING_AUTO_ENDED'

/**
 * One notification per recipient for the meetings of one team. A recipient's notification names the
 * first of their own meetings in the order given, so pass the one idle longest first, and counts only those
 */
const buildIdleMeetingNotifications = (
  type: IdleMeetingNotificationType,
  teamId: string,
  teamMeetings: {id: string}[],
  meetingIdsByRecipient: Map<string, string[]>
) =>
  [...meetingIdsByRecipient].flatMap(([userId, recipientMeetingIds]) => {
    const recipientMeetings = teamMeetings.filter(({id}) => recipientMeetingIds.includes(id))
    const [longestIdleMeeting] = recipientMeetings
    if (!longestIdleMeeting) return []
    return [
      {
        id: generateUID(),
        type,
        userId,
        teamId,
        meetingId: longestIdleMeeting.id,
        meetingCount: recipientMeetings.length
      }
    ]
  })

export default buildIdleMeetingNotifications
