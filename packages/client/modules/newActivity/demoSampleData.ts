// The made-up team and text the demo shows. The template's own columns, questions and scales come from the template

export const DEMO_PEOPLE = [
  {initials: 'AL', name: 'Alex', color: 'bg-sky-500', cursorColor: 'fill-sky-500'},
  {initials: 'PR', name: 'Priya', color: 'bg-fuscia-500', cursorColor: 'fill-fuscia-500'},
  {initials: 'SM', name: 'Sam', color: 'bg-gold-500', cursorColor: 'fill-gold-500'},
  {initials: 'JO', name: 'Jordan', color: 'bg-jade-500', cursorColor: 'fill-jade-500'},
  {initials: 'MI', name: 'Mia', color: 'bg-grape-500', cursorColor: 'fill-grape-500'}
] as const

export type DemoPerson = (typeof DEMO_PEOPLE)[number]

export const DEMO_ICEBREAKER = 'What’s something you’re looking forward to this month?'

export const DEMO_RETRO = {
  cards: [
    'Shipping felt calmer this time',
    'Reviews waited two days',
    'Pairing on the hard bug helped',
    'The demo ran long',
    'More time to test before release',
    'Docs were easy to find'
  ],
  mine: 'Release notes went out on time',
  theirs: 'Pull requests sat for two days',
  topic: 'Slow reviews',
  comment: 'Let’s set a one-day review target.',
  task: 'Add a review reminder to the team channel'
}

export const DEMO_ISSUES = [
  'Retry failed exports',
  'Fix the flaky upload test',
  'Filter the audit log by user',
  'Build the SSO settings page'
]

export const DEMO_ISSUE_QUERY = 'sprint = "Sprint 26"'

export const DEMO_STANDUP_ANSWERS = [
  ['Export retry logic', 'The flaky upload test', 'Audit log filters'],
  ['Reviewing the SSO pull request', 'Nothing', 'Billing alerts'],
  ['The SSO settings page', 'Waiting on design review', 'Invite flow copy']
]

export const DEMO_REPLY = 'I can pair on the flaky test after lunch.'

export const DEMO_TASKS = [
  'Ship the export retry',
  'Write the SSO docs',
  'Fix the flaky upload test'
]

export const DEMO_AGENDA_ITEMS = [
  'Flaky deploys on Mondays',
  'Onboarding docs',
  'Team offsite dates'
]

export const DEMO_HEALTH_QUESTIONS = [
  {category: 'Psychological Safety', question: 'It is safe to take a risk on this team.'},
  {category: 'Dependability', question: 'Everyone on this team pulls their weight.'},
  {category: 'Structure & Clarity', question: 'Our goals are clear to everyone on the team.'}
]
