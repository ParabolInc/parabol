import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {SetMeetingSettingsMutation$variables} from '../../__generated__/SetMeetingSettingsMutation.graphql'

export type DemoPhaseKey =
  | 'checkin'
  | 'teamHealthCheck'
  | 'reviewTasks'
  | 'reflect'
  | 'group'
  | 'vote'
  | 'discuss'
  | 'scope'
  | 'estimate'
  | 'responses'
  | 'summary'
  | 'respond'
  | 'results'
  | 'soloUpdates'
  | 'agenda'

export interface DemoPhase {
  key: DemoPhaseKey
  label: string
  description: string
  // how long each step of the phase's animation holds, in ms
  stepDurations: readonly number[]
}

// the phase that shows what a template holds: a new or edited template pauses at its start
export const TEMPLATE_PHASE_KEYS: Partial<Record<MeetingTypeEnum, DemoPhaseKey>> = {
  retrospective: 'reflect',
  poker: 'estimate',
  teamPrompt: 'responses',
  teamHealth: 'respond'
}

export const sumDurations = (durations: readonly number[]) =>
  durations.reduce((sum, duration) => sum + duration, 0)

// the setting that turns each optional phase off, as its switch beside the demo does
export const OPTIONAL_PHASE_OFF: Partial<
  Record<DemoPhaseKey, Omit<SetMeetingSettingsMutation$variables, 'settingsId'>>
> = {
  checkin: {checkinEnabled: false},
  teamHealthCheck: {teamHealthEnabled: false},
  reviewTasks: {reviewPastTasksEnabled: false}
}

const ICEBREAKER = {
  key: 'checkin',
  label: 'Icebreaker',
  description: 'Everyone answers one question in turn',
  stepDurations: [900, 1200, 600, 3300, 900, 1500]
} as const satisfies DemoPhase

// the phases each meeting type runs, keyed by the phase type its settings list
const RETRO_PHASES: Record<string, Omit<DemoPhase, 'description'> & {description?: string}> = {
  checkin: ICEBREAKER,
  TEAM_HEALTH: {
    key: 'teamHealthCheck',
    label: 'Team Health',
    description: 'Check how the team feels',
    stepDurations: [600, 900]
  },
  updates: {
    key: 'reviewTasks',
    label: 'Review Tasks',
    description: 'Review last retro’s tasks',
    stepDurations: [700, 1000, 900]
  },
  reflect: {key: 'reflect', label: 'Reflect', stepDurations: [500, 1600, 450, 750, 900, 800]},
  group: {
    key: 'group',
    label: 'Group',
    description: 'Sort cards into topics',
    stepDurations: [700, 450, 1100, 700, 900, 1400]
  },
  vote: {
    key: 'vote',
    label: 'Vote',
    description: 'Pick what to talk about',
    stepDurations: [600, 500, 500, 500, 500, 500, 1200]
  },
  discuss: {
    key: 'discuss',
    label: 'Discuss',
    description: 'Agree on next steps',
    stepDurations: [700, 1500, 400, 800, 1100]
  }
}

const POKER_PHASES: Record<string, DemoPhase> = {
  checkin: ICEBREAKER,
  SCOPE: {
    key: 'scope',
    label: 'Scope',
    description: 'Pull in issues from Jira, GitHub, Linear and more',
    stepDurations: [600, 450, 450, 450, 1200]
  },
  ESTIMATE: {
    key: 'estimate',
    label: 'Estimate',
    description: 'Vote in secret, reveal together, agree on a score',
    stepDurations: [700, 700, 450, 450, 600, 800, 350, 1300, 1300]
  }
}

const CHECKIN_PHASES: Record<string, DemoPhase> = {
  checkin: ICEBREAKER,
  updates: {
    key: 'soloUpdates',
    label: 'Solo Updates',
    description: 'Each person walks through their tasks',
    stepDurations: [700, 1000, 900]
  },
  agendaitems: {
    key: 'agenda',
    label: 'Team Agenda',
    description: 'Work through each item, add tasks',
    stepDurations: [700, 1900, 700, 800, 1200]
  }
}

const STANDUP_PHASES: DemoPhase[] = [
  {
    key: 'responses',
    label: 'Responses',
    description:
      'Everyone answers on their own time, and anyone can reply in a thread under an update',
    stepDurations: [900, 2100, 1100, 1500, 1100, 1400]
  },
  {
    key: 'summary',
    label: 'Summary',
    description: 'Every update is kept in a Page that anyone on the team can search later',
    stepDurations: [1000, 1800, 1400, 1700, 1500, 2600]
  }
]

const TEAM_HEALTH_PHASES: DemoPhase[] = [
  {
    key: 'respond',
    label: 'Respond',
    description: 'Rate one question per category from 1 to 5, anonymously',
    stepDurations: [700, 700, 1800, 700, 1000]
  },
  {
    key: 'results',
    label: 'Results',
    description: 'Scores by category once 3 people answer',
    stepDurations: [1100, 1600]
  }
]

const PHASES_BY_TYPE: Partial<Record<MeetingTypeEnum, Record<string, DemoPhase>>> = {
  poker: POKER_PHASES,
  action: CHECKIN_PHASES
}

// The phases a meeting of this type would run with the team's settings, in meeting order
export const getDemoPhases = (
  type: MeetingTypeEnum,
  phaseTypes: readonly string[],
  isAnonymous: boolean
): DemoPhase[] => {
  if (type === 'teamPrompt') return STANDUP_PHASES
  if (type === 'teamHealth') return TEAM_HEALTH_PHASES
  if (type === 'retrospective') {
    return phaseTypes.flatMap((phaseType) => {
      const phase = RETRO_PHASES[phaseType]
      if (!phase) return []
      const description =
        phase.description ?? (isAnonymous ? 'Write cards anonymously' : 'Write cards with names')
      return [{...phase, description}]
    })
  }
  const phasesByType = PHASES_BY_TYPE[type] ?? {}
  return phaseTypes.flatMap((phaseType) => phasesByType[phaseType] ?? [])
}
