import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'

export const MEETING_TYPE_ORDER = [
  'retrospective',
  'poker',
  'teamPrompt',
  'teamHealth',
  'action'
] as const satisfies readonly MeetingTypeEnum[]

interface MeetingTypeInfo {
  name: string
  line: string
  startLabel: string
  allTemplatesTitle: string
  // the meeting name the schedule dialog suggests
  placeholder: string
  // full class strings, so the Tailwind scanner sees them
  ink: string
  tint: string
  // a fill that white text reads on (4.5:1 or better), for what the calendar is proposing
  solid: string
  radio: string
}

export const MEETING_TYPE_INFO: Record<MeetingTypeEnum, MeetingTypeInfo> = {
  retrospective: {
    name: 'Retrospective',
    line: 'Look back on recent work and agree what to change',
    startLabel: 'Start retrospective',
    allTemplatesTitle: 'All retrospective templates',
    placeholder: 'Retro',
    ink: 'text-grape-600 dark:text-grape-300',
    tint: 'bg-grape-500/15',
    solid: 'bg-grape-600',
    radio: 'border-grape-600 dark:border-grape-300'
  },
  poker: {
    name: 'Sprint Poker',
    line: 'Estimate backlog issues together',
    startLabel: 'Start Sprint Poker',
    allTemplatesTitle: 'All Sprint Poker templates',
    placeholder: 'Poker',
    ink: 'text-tomato-700 dark:text-tomato-300',
    tint: 'bg-tomato-500/15',
    solid: 'bg-tomato-700',
    radio: 'border-tomato-700 dark:border-tomato-300'
  },
  teamPrompt: {
    name: 'Standup',
    line: 'Everyone answers on their own time',
    startLabel: 'Start standup',
    allTemplatesTitle: 'All standup templates',
    placeholder: 'Standup',
    ink: 'text-aqua-700 dark:text-aqua-300',
    tint: 'bg-aqua-500/15',
    solid: 'bg-aqua-700',
    radio: 'border-aqua-700 dark:border-aqua-300'
  },
  teamHealth: {
    name: 'Team Health',
    line: 'Anonymous 1 to 5 ratings, tracked over time',
    startLabel: 'Start Team Health',
    allTemplatesTitle: 'All Team Health templates',
    placeholder: 'Team Health',
    ink: 'text-rose-700 dark:text-rose-300',
    tint: 'bg-rose-500/15',
    solid: 'bg-rose-700',
    radio: 'border-rose-700 dark:border-rose-300'
  },
  action: {
    name: 'Team Check-in',
    line: 'The weekly meeting: icebreaker, updates, agenda',
    startLabel: 'Start check-in',
    allTemplatesTitle: 'All check-in templates',
    placeholder: 'Check-in',
    ink: 'text-jade-700 dark:text-jade-300',
    tint: 'bg-jade-500/15',
    solid: 'bg-jade-700',
    radio: 'border-jade-700 dark:border-jade-300'
  }
}
