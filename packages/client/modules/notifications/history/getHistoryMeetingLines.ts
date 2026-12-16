import type {MeetingTypeEnum} from '../../../__generated__/MeetingCard_meeting.graphql'
import {MeetingTypeToReadable} from '../../../utils/meetings/lookups'
import plural from '../../../utils/plural'
import getHistoryRowTime from './getHistoryRowTime'

export interface HistoryMeetingCounts {
  meetingType: MeetingTypeEnum
  agendaItemCount?: number | null
  commentCount?: number | null
  reflectionCount?: number | null
  responseCount?: number | null
  storyCount?: number | null
  taskCount?: number | null
  topicCount?: number | null
}

interface CountPart {
  field: Exclude<keyof HistoryMeetingCounts, 'meetingType'>
  singular: string
  pluralWord?: string
}

const countPartsByMeetingType: Record<MeetingTypeEnum, readonly CountPart[]> = {
  retrospective: [
    {field: 'reflectionCount', singular: 'reflection'},
    {field: 'topicCount', singular: 'topic'},
    {field: 'taskCount', singular: 'task'}
  ],
  action: [
    {field: 'agendaItemCount', singular: 'agenda item'},
    {field: 'commentCount', singular: 'comment'},
    {field: 'taskCount', singular: 'task'}
  ],
  teamPrompt: [
    {field: 'responseCount', singular: 'response'},
    {field: 'commentCount', singular: 'reply', pluralWord: 'replies'},
    {field: 'taskCount', singular: 'task'}
  ],
  poker: [
    {field: 'storyCount', singular: 'story', pluralWord: 'stories'},
    {field: 'commentCount', singular: 'comment'}
  ],
  teamHealth: []
}

const getHistoryMeetingLines = (
  meeting: HistoryMeetingCounts & {teamName: string | null; createdAt: string},
  now: number
) => {
  const {meetingType, teamName, createdAt} = meeting
  const dateText = getHistoryRowTime(createdAt, now, {isAlwaysAbsolute: true})
  const placeParts = [teamName, MeetingTypeToReadable[meetingType], dateText]
  const placeLine = placeParts.filter(Boolean).join(' · ')
  const countTexts = countPartsByMeetingType[meetingType].flatMap((part) => {
    const count = meeting[part.field]
    if (count === null || count === undefined) return []
    return [`${count} ${plural(count, part.singular, part.pluralWord)}`]
  })
  return {placeLine, countsLine: countTexts.length > 0 ? countTexts.join(' · ') : null}
}

export default getHistoryMeetingLines
