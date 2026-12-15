import {DEMO_AGENDA_ITEMS, DEMO_PEOPLE} from './demoSampleData'

export const DEMO_AGENDA_TOPIC = {
  content: DEMO_AGENDA_ITEMS[0] ?? '',
  owner: DEMO_PEOPLE[1]
}

export const DEMO_AGENDA_COMMENT = {
  person: DEMO_PEOPLE[0],
  text: 'Let’s deploy on Tuesdays instead.'
}

export const DEMO_AGENDA_TASK = {
  creator: DEMO_PEOPLE[0],
  assignee: DEMO_PEOPLE[3],
  content: 'Move the weekly deploy to Tuesday'
}
