import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'

// Parabol's short list for each meeting type, in the order it shows; the rest wait under All templates
const FEATURED_TEMPLATE_IDS: Partial<Record<MeetingTypeEnum, readonly string[]>> = {
  action: ['action'],
  retrospective: [
    'startStopContinueTemplate',
    'original4Template',
    'whatWentWellTemplate',
    'gladSadMadTemplate',
    'fourLsTemplate',
    'workingStuckTemplate'
  ],
  poker: [
    'estimatedEffortTemplate',
    'wsjfTemplate',
    'moscowPrioritizationTemplate',
    'ricePrioritizationTemplate'
  ],
  teamPrompt: [
    'teamPrompt',
    'enterpriseDailyStandupTemplate',
    'weeklyWinsAndPrioritiesTemplate',
    'demoDayTemplate'
  ],
  teamHealth: [
    'everythingBagelTemplate',
    'spotifySquadHealthCheckTemplate',
    'edmondsonPsychologicalSafetyTemplate',
    'googleProjectAristotleTemplate',
    'lencioniFiveDysfunctionsTemplate'
  ]
}

export default FEATURED_TEMPLATE_IDS
