import type {Dayjs} from 'dayjs'
import {
  DEMO_STANDUP_TEAMMATE,
  DEMO_STANDUP_VIEWER,
  getDemoStandupAnswers
} from './demoStandupSampleData'

// the word searched for, which the viewer's update holds whatever questions the template asks
export const DEMO_SUMMARY_KEYWORD = 'flaky'
export const DEMO_SUMMARY_TEAM = 'Product'

const formatDay = (day: Dayjs) => day.format('MMM D, YYYY')

// as the app names a meeting's summary Page
export const getDemoSummaryTitle = (meetingName: string, day: Dayjs) =>
  `${meetingName} - ${formatDay(day)}`

// the updates a standup's summary Page keeps, which leave out the replies under them
export const getDemoSummaryUpdates = (questionCount: number) =>
  [DEMO_STANDUP_VIEWER, DEMO_STANDUP_TEAMMATE].map((update) => ({
    person: update.person,
    answers: getDemoStandupAnswers(update, questionCount)
  }))

// the team's earlier summaries, searched along with today's
export const getDemoPastSummaries = (today: Dayjs) => [
  {title: getDemoSummaryTitle('Standup', today.subtract(1, 'day')), snippet: null},
  {
    title: getDemoSummaryTitle('Retro #12', today.subtract(14, 'day')),
    snippet: 'Flaky tests keep blocking our Friday deploys'
  },
  {title: getDemoSummaryTitle('Sprint Poker #8', today.subtract(15, 'day')), snippet: null}
]
