import {DEMO_PEOPLE} from './demoSampleData'

export const DEMO_ISSUE_KEYS = ['PAR-412', 'PAR-413', 'PAR-414', 'PAR-415']

export const DEMO_STORY_DESCRIPTION =
  'When an export fails on a network error, retry it three times before showing the error.'

export const DEMO_ESTIMATE_FIELD = 'Story Points'

// each voter in the order they vote, and the numbered card they pick
export const DEMO_POKER_VOTES = [
  {person: DEMO_PEOPLE[0], numberedValueIdx: 3},
  {person: DEMO_PEOPLE[1], numberedValueIdx: 3},
  {person: DEMO_PEOPLE[2], numberedValueIdx: 4},
  {person: DEMO_PEOPLE[3], numberedValueIdx: 2}
]
