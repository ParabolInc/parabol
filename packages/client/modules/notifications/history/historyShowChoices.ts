import type {MeetingTypeEnum} from '../../../__generated__/HistoryRouteQuery.graphql'
import {MeetingTypeToReadable} from '../../../utils/meetings/lookups'

export type HistoryShowKind = 'team' | 'organization'

export type HistoryShowValue = MeetingTypeEnum | 'notifications' | 'meetings'

export interface HistoryShowChoice {
  value: HistoryShowValue
  label: string
  shortLabel: string
}

export const HISTORY_MEETING_TYPES = [
  'retrospective',
  'action',
  'poker',
  'teamPrompt',
  'teamHealth'
] as const satisfies readonly MeetingTypeEnum[]

const NOTIFICATIONS_CHOICE = {
  value: 'notifications',
  label: 'Notifications',
  shortLabel: 'Notifications'
} as const satisfies HistoryShowChoice

const SHORT_MEETING_LABELS = {
  retrospective: 'Retros',
  action: 'Check-ins',
  poker: 'Poker',
  teamPrompt: 'Standups',
  teamHealth: 'Team Health'
} satisfies Record<MeetingTypeEnum, string>

export const HISTORY_TEAM_SHOW_CHOICES: readonly HistoryShowChoice[] = [
  ...HISTORY_MEETING_TYPES.map((meetingType) => ({
    value: meetingType,
    label: MeetingTypeToReadable[meetingType],
    shortLabel: SHORT_MEETING_LABELS[meetingType]
  })),
  NOTIFICATIONS_CHOICE
]

export const HISTORY_ORG_SHOW_CHOICES: readonly HistoryShowChoice[] = [
  NOTIFICATIONS_CHOICE,
  {value: 'meetings', label: "Meetings from teams you're on", shortLabel: 'Meetings'}
]

export const HISTORY_SHOW_CHOICES_BY_KIND: Record<HistoryShowKind, readonly HistoryShowChoice[]> = {
  team: HISTORY_TEAM_SHOW_CHOICES,
  organization: HISTORY_ORG_SHOW_CHOICES
}

export const getDefaultHistoryShow = (kind: HistoryShowKind): readonly HistoryShowValue[] =>
  kind === 'team' ? HISTORY_TEAM_SHOW_CHOICES.map(({value}) => value) : ['notifications']
