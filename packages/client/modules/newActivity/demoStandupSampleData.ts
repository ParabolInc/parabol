import {DEMO_PEOPLE, DEMO_REPLY, DEMO_STANDUP_ANSWERS} from './demoSampleData'

export interface DemoStandupQuestion {
  question: string
  description: string
  color: string
}

interface DemoStandupUpdate {
  answers: readonly string[]
  // the whole update, for a template that asks one question
  soleAnswer: string
}

export const DEMO_STANDUP_VIEWER = {
  person: DEMO_PEOPLE[0],
  sharedAt: 'Just now',
  answers: [...(DEMO_STANDUP_ANSWERS[0] ?? []), 'Release notes'],
  soleAnswer: 'Export retry logic, then the flaky upload test'
}

export const DEMO_STANDUP_TEAMMATE = {
  person: DEMO_PEOPLE[1],
  sharedAt: '2 hours ago',
  answers: DEMO_STANDUP_ANSWERS[1] ?? [],
  soleAnswer: 'Reviewing the SSO pull request, then billing alerts'
}

export const DEMO_STANDUP_REPLIES = [
  {person: DEMO_PEOPLE[3], text: 'Is it the upload proxy again?'},
  {person: DEMO_PEOPLE[1], text: DEMO_REPLY}
]

// a template can ask more questions than there are sample answers
export const getDemoStandupAnswers = (update: DemoStandupUpdate, questionCount: number) =>
  questionCount === 1
    ? [update.soleAnswer]
    : Array.from(
        {length: questionCount},
        (_, idx) => update.answers[idx % update.answers.length] ?? ''
      )
