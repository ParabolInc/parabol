import {DEMO_AGENDA_ITEMS, DEMO_PEOPLE} from './demoSampleData'

const [firstTopic = '', secondTopic = '', thirdTopic = ''] = DEMO_AGENDA_ITEMS

export const DEMO_AGENDA_LIST = [
  {content: firstTopic, owner: DEMO_PEOPLE[1]},
  {content: secondTopic, owner: DEMO_PEOPLE[2]},
  {content: thirdTopic, owner: DEMO_PEOPLE[3]},
  {content: 'Hiring update', owner: DEMO_PEOPLE[4]}
] as const

export const DEMO_AGENDA_TOPIC = DEMO_AGENDA_LIST[0]

export const DEMO_AGENDA_COMMENT = {
  person: DEMO_PEOPLE[0],
  text: 'Let’s deploy on Tuesdays instead.'
}

export const DEMO_AGENDA_TASK = {
  creator: DEMO_PEOPLE[0],
  assignee: DEMO_PEOPLE[3],
  content: 'Move the weekly deploy to Tuesday'
}
