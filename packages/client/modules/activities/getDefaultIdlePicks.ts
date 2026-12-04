import getEndMeetingEffects, {
  type EndingMeeting,
  type EndMeetingEffects
} from '~/utils/meetings/getEndMeetingEffects'

export interface IdlePickCandidate extends EndingMeeting {
  id: string
  idleDays: number
}

export interface DefaultIdlePicks {
  pickedIds: ReadonlySet<string>
  needsLookIds: ReadonlySet<string>
}

const getDefaultIdlePicks = (meetings: readonly IdlePickCandidate[]): DefaultIdlePicks => {
  const pickedIds = new Set<string>()
  const needsLookIds = new Set<string>()
  meetings.forEach((meeting) => {
    const endMeetingEffects: EndMeetingEffects | undefined = getEndMeetingEffects(meeting)
    const isSafeToEnd =
      !!endMeetingEffects && !endMeetingEffects.clearsAgenda && !endMeetingEffects.archivesDoneTasks
    if (isSafeToEnd) {
      pickedIds.add(meeting.id)
    } else {
      needsLookIds.add(meeting.id)
    }
  })
  return {pickedIds, needsLookIds}
}

export default getDefaultIdlePicks
