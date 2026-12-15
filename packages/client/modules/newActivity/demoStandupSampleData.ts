import {DEMO_PEOPLE, DEMO_STANDUP_ANSWERS} from './demoSampleData'

export const DEMO_STANDUP_TEMPLATE_NAME = 'Standup'

export const DEMO_STANDUP_EARLY_POSTER = {
  person: DEMO_PEOPLE[1],
  sharedAt: '2 hours ago',
  answers: ['Export retry logic, then the flaky upload test']
}

export const DEMO_STANDUP_LATE_POSTER = {
  person: DEMO_PEOPLE[2],
  sharedAt: 'Just now',
  answers: DEMO_STANDUP_ANSWERS[1] ?? []
}

export const DEMO_STANDUP_COMMENT = {
  person: DEMO_PEOPLE[3],
  text: 'Is it the upload proxy again?'
}
