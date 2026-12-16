import '../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import TaskInvolves from '../TaskInvolves'

let mockNotification: object
let mockSeeTheTask: (() => void) | undefined
const mockNavigate = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockNotification
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('../../hooks/useTipTapTaskEditor', () => ({
  useTipTapTaskEditor: () => ({editor: {}})
}))
jest.mock('../../mutations/SetNotificationStatusMutation', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../NotificationTemplate', () => ({
  __esModule: true,
  default: ({action}: {action: ReactNode}) => <div>{action}</div>
}))
jest.mock('~/components/NotificationAction', () => ({
  __esModule: true,
  default: ({onClick}: {onClick: () => void}) => {
    mockSeeTheTask = onClick
    return null
  }
}))
jest.mock('../TipTapEditor/TipTapEditor', () => ({
  TipTapEditor: () => null
}))

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  mockNavigate.mockClear()
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test.each([
  ['an untagged task', [], '/team/team1/tasks'],
  ['an archived task', ['archived'], '/team/team1/archive']
])('See the task opens the board for %s', (_caseName, tags, expectedPath) => {
  mockNotification = {
    id: 'notification1',
    changeAuthor: {user: {picture: null, preferredName: 'Sam Kim'}},
    involvement: 'ASSIGNEE',
    status: 'UNREAD',
    team: {id: 'team1', name: 'C Team'},
    task: {id: 'task1', content: '{}', status: 'active', tags, user: null}
  }
  act(() => root.render(<TaskInvolves notification={{} as never} />))
  act(() => mockSeeTheTask!())
  expect(mockNavigate).toHaveBeenCalledWith({href: expectedPath})
})
