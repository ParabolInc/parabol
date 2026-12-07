import '../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import TimelineEventTeamPromptComplete from '../TimelineEventTeamPromptComplete'

let mockTimelineEvent: object

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockTimelineEvent
}))
jest.mock('../TimelineEventCard', () => ({
  __esModule: true,
  default: ({children}: {children: ReactNode}) => <div>{children}</div>
}))
jest.mock('../StyledLink', () => ({
  __esModule: true,
  default: ({children}: {children: ReactNode}) => <a>{children}</a>
}))

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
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
  act(() => root.render(<TimelineEventTeamPromptComplete timelineEvent={{} as never} />))
}

test('the standup card counts comments as replies', () => {
  render(4)
  expect(container.textContent).toContain('You all wrote 4 replies')
  render(1)
  expect(container.textContent).toContain('You all wrote 1 reply ')
})
