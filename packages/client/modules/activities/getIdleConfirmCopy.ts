import getEndMeetingEffects, {
  type EndingMeeting,
  type EndMeetingEffects
} from '~/utils/meetings/getEndMeetingEffects'
import plural from '~/utils/plural'

export interface IdleConfirmMeeting extends EndingMeeting {
  name: string
  team: {name: string}
}

export interface IdleConfirmCopy {
  title: string
  lines: string[]
  yesLabel: string
}

const getCheckInLine = (checkIns: readonly IdleConfirmMeeting[]) => {
  const [firstCheckIn] = checkIns
  return firstCheckIn && checkIns.length === 1
    ? `${firstCheckIn.name} also clears ${firstCheckIn.team.name}’s agenda and archives its done tasks.`
    : `${checkIns.length} check-ins also clear their teams’ agendas and archive their done tasks.`
}

const getRetroLine = (retros: readonly IdleConfirmMeeting[]) => {
  const [firstRetro] = retros
  return firstRetro && retros.length === 1
    ? `${firstRetro.name} also archives ${firstRetro.team.name}’s done tasks.`
    : `${retros.length} retros also archive their teams’ done tasks.`
}

const getIdleConfirmCopy = (pickedMeetings: readonly IdleConfirmMeeting[]): IdleConfirmCopy => {
  const meetingCount = `${pickedMeetings.length} ${plural(pickedMeetings.length, 'meeting')}`
  const clearingCheckIns: IdleConfirmMeeting[] = []
  const archivingRetros: IdleConfirmMeeting[] = []
  pickedMeetings.forEach((meeting) => {
    const endMeetingEffects: EndMeetingEffects | undefined = getEndMeetingEffects(meeting)
    if (!endMeetingEffects) return
    if (endMeetingEffects.clearsAgenda) {
      clearingCheckIns.push(meeting)
    } else if (meeting.meetingType === 'retrospective' && endMeetingEffects.archivesDoneTasks) {
      archivingRetros.push(meeting)
    }
  })
  const lines = [
    pickedMeetings.length === 1
      ? 'It closes for its team and sends its summary. You can’t undo this.'
      : 'Each one closes for its team and sends its summary. You can’t undo this.'
  ]
  if (clearingCheckIns.length > 0) lines.push(getCheckInLine(clearingCheckIns))
  if (archivingRetros.length > 0) lines.push(getRetroLine(archivingRetros))
  return {title: `End ${meetingCount}?`, lines, yesLabel: `Yes, end ${meetingCount}`}
}

export const getIdleEndingLabel = (index: number, total: number) =>
  `Ending ${index + 1} of ${total}…`

export const getIdleEndedMessage = (endedCount: number, totalCount: number) => {
  const idleMeetings = `idle ${plural(totalCount, 'meeting')}`
  if (endedCount === 0) return `Couldn’t end ${totalCount} ${idleMeetings}.`
  if (endedCount === totalCount) return `Ended ${totalCount} ${idleMeetings}.`
  return `Ended ${endedCount} of ${totalCount} ${idleMeetings}.`
}

export default getIdleConfirmCopy
