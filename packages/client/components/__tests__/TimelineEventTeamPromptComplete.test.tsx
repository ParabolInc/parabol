import '../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {TimelineEventTeamPromptComplete_timelineEvent$key} from '../../__generated__/TimelineEventTeamPromptComplete_timelineEvent.graphql'
import TimelineEventTeamPromptComplete from '../TimelineEventTeamPromptComplete'

let mockTimelineEvent: object

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_node: object, ref: object) => (ref === timelineEventRef ? mockTimelineEvent : ref)
}))
jest.mock('../TimelineEventCard', () => ({
  __esModule: true,
  default: ({children}: {children: ReactNode}) => <div>{children}</div>
}))
jest.mock('../StyledLink', () => ({
  __esModule: true,
  default: ({children}: {children: ReactNode}) => <a>{children}</a>
}))

const timelineEventRef: TimelineEventTeamPromptComplete_timelineEvent$key = {
  ' $fragmentSpreads': {TimelineEventTeamPromptComplete_timelineEvent: true}
}

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try {
    act(() => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const render = (commentCount: number) => {
  mockTimelineEvent = {
    team: {id: 'team1', name: 'Parabol'},
    meeting: {
      id: 'meeting1',
      name: 'Daily Standup',
      responseCount: 3,
      taskCount: 1,
      commentCount,
      locked: false,
      organization: {id: 'org1', viewerOrganizationUser: {id: 'orgUser1'}},
      summaryPageId: null
    }
  }
  act(() => root.render(<TimelineEventTeamPromptComplete timelineEvent={timelineEventRef} />))
}

test('the standup card counts comments as replies', () => {
  render(4)
  expect(container.textContent).toContain('You all wrote 4 replies')
  render(1)
  expect(container.textContent).toContain('You all wrote 1 reply ')
})
