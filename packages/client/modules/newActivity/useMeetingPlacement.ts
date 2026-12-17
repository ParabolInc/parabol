import {useLocation, useNavigate} from '@tanstack/react-router'
import dayjs from 'dayjs'
import {useEffect, useState} from 'react'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import {resolveMeetingStart} from './meetingCalendarDays'
import {type NewActivitySearch, toNewActivitySearch} from './newActivitySearch'
import {
  canRepeat,
  getDefaultRecurrence,
  keepStartDay,
  type MeetingRecurrence,
  moveToChosenDay,
  type PendingMeeting,
  weekdayOf
} from './pendingMeeting'

// what New Activity has picked, which the meeting being placed is
interface PlacedMeeting {
  type: MeetingTypeEnum
  template: {readonly id: string; readonly name: string} | undefined
  teamId: string | undefined
  teamTemplateId: string | null | undefined
  // Team Health starts for several teams of an organization at once
  teamIds: readonly string[]
}

const NO_REPEAT: MeetingRecurrence = {interval: 0, weekdays: []}

// Where the meeting being scheduled sits, and how each type of meeting repeats. Opening the
// calendar places it where it last was, or in the next open slot, and while the calendar is open
// the URL names all of it, so the link can be shared
const useMeetingPlacement = (
  link: NewActivitySearch,
  isScheduling: boolean,
  meeting: PlacedMeeting
) => {
  const {type, template, teamId, teamTemplateId, teamIds} = meeting
  const navigate = useNavigate()
  const {pathname, searchStr} = useLocation()
  const [start, setStart] = useState(link.start)
  const [recurrences, setRecurrences] = useState<
    Partial<Record<MeetingTypeEnum, MeetingRecurrence>>
  >(() => (link.type && link.recurrence ? {[link.type]: link.recurrence} : {}))
  const [wasScheduling, setWasScheduling] = useState(false)
  if (isScheduling !== wasScheduling) {
    setWasScheduling(isScheduling)
    if (isScheduling) setStart(resolveMeetingStart(start, dayjs()))
  }
  const recurrence =
    start && canRepeat(type)
      ? keepStartDay(recurrences[type] ?? getDefaultRecurrence(type, start), start)
      : NO_REPEAT
  const search = toNewActivitySearch({
    type,
    templateId: template?.id ?? null,
    teamIds,
    start,
    recurrence: start ? recurrence : null
  })
  useEffect(() => {
    if (!isScheduling || pathname !== '/new-activity') return
    if (new URLSearchParams(searchStr).toString() === search) return
    navigate({href: `/new-activity?${search}`, replace: true, state: true, resetScroll: false})
  }, [isScheduling, search])
  const changeRecurrence = (nextRecurrence: MeetingRecurrence) => {
    setRecurrences({...recurrences, [type]: nextRecurrence})
    const {interval, weekdays} = nextRecurrence
    if (start && interval > 0 && !weekdays.includes(weekdayOf(start))) {
      setStart(moveToChosenDay(start, weekdays))
    }
  }
  const pending: PendingMeeting | null =
    start && teamId
      ? {
          type,
          templateId: template?.id,
          templateName: template?.name,
          teamId,
          teamTemplateId,
          healthTeamIds: teamIds,
          start,
          recurrence
        }
      : null
  return {pending, pickSlot: setStart, cancel: () => setStart(null), changeRecurrence}
}

export default useMeetingPlacement
