import {OLD_IDLE_DAYS} from './getIdleDays'

const THREE_MONTHS_IDLE_DAYS = 90

export type IdleAgeGroupKey = 'threeMonthsOrMore' | 'oneToThreeMonths' | 'underAMonth'

export interface AgeGroupableMeeting {
  name: string
  idleDays: number
  updatedAt?: string | null
}

export interface IdleAgeGroup<T extends AgeGroupableMeeting> {
  key: IdleAgeGroupKey
  label: string
  meetings: T[]
  summary: string
}

const AGE_GROUPS: {key: IdleAgeGroupKey; label: string}[] = [
  {key: 'threeMonthsOrMore', label: '3 months or more'},
  {key: 'oneToThreeMonths', label: '1 to 3 months'},
  {key: 'underAMonth', label: 'Under a month'}
]

const getAgeGroupKey = (idleDays: number): IdleAgeGroupKey => {
  if (idleDays >= THREE_MONTHS_IDLE_DAYS) return 'threeMonthsOrMore'
  if (idleDays >= OLD_IDLE_DAYS) return 'oneToThreeMonths'
  return 'underAMonth'
}

const getSummary = (names: string[]) => {
  const [firstName = '', secondName = ''] = names
  if (names.length <= 1) return firstName
  if (names.length === 2) return `${firstName} and ${secondName}`
  return `${firstName}, ${secondName} and ${names.length - 2} more`
}

const getUpdatedAtTime = ({updatedAt}: AgeGroupableMeeting) => Date.parse(updatedAt ?? '') || 0

const oldestFirst = (meeting: AgeGroupableMeeting, otherMeeting: AgeGroupableMeeting) =>
  otherMeeting.idleDays - meeting.idleDays ||
  getUpdatedAtTime(meeting) - getUpdatedAtTime(otherMeeting)

const groupIdleMeetingsByAge = <T extends AgeGroupableMeeting>(
  meetings: readonly T[]
): IdleAgeGroup<T>[] => {
  const sortedMeetings = [...meetings].sort(oldestFirst)
  return AGE_GROUPS.flatMap(({key, label}) => {
    const groupMeetings = sortedMeetings.filter(({idleDays}) => getAgeGroupKey(idleDays) === key)
    if (!groupMeetings.length) return []
    const summary = getSummary(groupMeetings.map(({name}) => name))
    return [{key, label, meetings: groupMeetings, summary}]
  })
}

export default groupIdleMeetingsByAge
