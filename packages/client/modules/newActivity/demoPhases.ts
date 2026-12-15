import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'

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

const ICEBREAKER = {
  key: 'checkin',
  label: 'Icebreaker',
  description: 'Warm up with one question',
  stepDurations: [800, 700, 700, 700, 600]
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
    stepDurations: [600, 350, 950, 650, 1000]
  },
  vote: {
    key: 'vote',
    label: 'Vote',
    description: 'Pick what to talk about',
    stepDurations: [450, 320, 320, 320, 320, 320, 1000]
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
    stepDurations: [400, 350, 350, 350, 900]
  },
  ESTIMATE: {
    key: 'estimate',
    label: 'Estimate',
    description: 'Vote in secret, reveal together, agree on a score',
    stepDurations: [500, 350, 350, 350, 450, 700, 1200]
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
    stepDurations: [700, 1400, 400, 700, 1000]
  }
}

const STANDUP_PHASES: DemoPhase[] = [
  {
    key: 'responses',
    label: 'Responses',
    description:
      'Everyone answers on their own time, and anyone can reply in a thread under an update',
    stepDurations: [600, 1600, 400, 700, 900, 1400, 1100]
  }
]

const TEAM_HEALTH_PHASES: DemoPhase[] = [
  {
    key: 'respond',
    label: 'Respond',
    description: 'Rate one question per category from 1 to 5, anonymously',
    stepDurations: [600, 500, 400, 600, 900]
  },
  {
    key: 'results',
    label: 'Results',
    description: 'Scores by category once 3 people answer',
    stepDurations: [300, 1300, 1000]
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
