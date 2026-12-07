import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, type ReactNode, type RefObject, useState} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {Environment, Network, Observable, RecordSource, Store} from 'relay-runtime'
import type {TaskInvolvesPane_notification$key} from '../../../../__generated__/TaskInvolvesPane_notification.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import type {NotificationContentRender} from '../../content/NotificationContent'
import TaskInvolvesPane from '../TaskInvolvesPane'

let mockAtmosphere: Environment & {viewerId: string}
let mockDeleteTaskHere: () => void = () => {}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))
jest.mock('../../content/NotificationContentPicker', () => ({
  __esModule: true,
  default: ({notification, children}: {notification: never; children: NotificationContentRender}) =>
    jest
      .requireActual('react')
      .createElement(jest.requireActual('../../content/TaskInvolvesContent').default, {
        notification,
        children
      })
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../../components/NullableTask/NullableTask', () => ({
  __esModule: true,
  default: ({
    area,
    task,
    showStatusLabel,
    onDelete
  }: {
    area: string
    task: {id: string}
    showStatusLabel?: boolean
    onDelete: () => void
  }) => {
    mockDeleteTaskHere = onDelete
    return jest.requireActual('react').createElement('div', {
      'data-task-card': task.id,
      'data-area': area,
      'data-status-label': String(showStatusLabel)
    })
  }
}))
jest.mock('../TaskCreatedInNote', () => ({
  __esModule: true,
  default: ({task}: {task: {id: string}}) =>
    jest.requireActual('react').createElement('p', {'data-created-in': task.id})
}))
jest.mock('../TaskMarkDoneButton', () => ({
  __esModule: true,
  default: ({
    taskId,
    notificationId,
    buttonRef
  }: {
    taskId: string
    notificationId: string
    buttonRef?: RefObject<HTMLButtonElement | null>
  }) =>
    jest
      .requireActual('react')
      .createElement(
        'button',
        {type: 'button', ref: buttonRef, 'data-mark-done': `${taskId} ${notificationId}`},
        'Mark done'
      )
}))

const frozenNow = new Date('2026-12-05T10:00:00').getTime()

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  jest.spyOn(Date, 'now').mockReturnValue(frozenNow)
})

afterAll(async () => {
  jest.restoreAllMocks()
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockDeleteTaskHere = () => {}
  mockAtmosphere = Object.assign(
    new Environment({
      network: Network.create(() => Observable.create(() => {})),
      store: new Store(
        new RecordSource({
          notification1: {
            __id: 'notification1',
            __typename: 'NotifyTaskInvolves',
            id: 'notification1',
            task: {__ref: 'task1'}
          },
          task1: {__id: 'task1', __typename: 'Task', id: 'task1', status: 'active'}
        })
      )
    }),
    {viewerId: 'user1'}
  )
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const ownedOpenTask = {id: 'task1', status: 'active', tags: [], userId: 'user1'}

const makeNotification = (task: object | null) =>
  ({
    id: 'notification1',
    createdAt: '2026-12-05T06:00:00',
    involvement: 'ASSIGNEE',
    changeAuthor: {user: {preferredName: 'Jo', picture: null}},
    team: {id: 'team1', name: 'Beta'},
    task
  }) as unknown as TaskInvolvesPane_notification$key

let showTask: (task: object | null) => void = () => {}

const TaskPaneLive = ({initialTask}: {initialTask: object | null}) => {
  const [task, setTask] = useState(initialTask)
  showTask = setTask
  return <TaskInvolvesPane notification={makeNotification(task)} />
}

const renderInRouter = async (element: ReactNode) => {
  const router = createTestRouter({
    routes: {'/notifications': element},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const renderPane = (task: object | null) => renderInRouter(<TaskPaneLive initialTask={task} />)

const taskCard = () => container.querySelector('[data-task-card]')
const createdInNote = () => container.querySelector('[data-created-in]')
const markDoneButtons = () => container.querySelectorAll('[data-mark-done]')
const links = () => Array.from(container.querySelectorAll('a'))
const resolvedLine = () => container.querySelector('[role="status"]')
const mutedCardText = 'This task was deleted or is private'

test('shows the task card with its status word under Task', async () => {
  await renderPane(ownedOpenTask)
  const taskSection = container.querySelector('section')!
  expect(taskSection.querySelector('h3')!.textContent).toBe('Task')
  expect(taskSection.contains(taskCard())).toBe(true)
  expect(taskCard()!.getAttribute('data-task-card')).toBe('task1')
  expect(taskCard()!.getAttribute('data-area')).toBe('userDash')
  expect(taskCard()!.getAttribute('data-status-label')).toBe('true')
  expect(container.querySelector('h2')!.textContent).toBe('Jo assigned you a task on Beta')
  expect(container.querySelector('h2 + p')!.textContent).toBe('4 hours ago')
  expect(container.textContent).not.toContain(mutedCardText)
})

test.each([
  ['the owner', 'user1', 1],
  ['someone else', 'user2', 0]
])(
  'offers Mark done only to the owner of an open task (%s)',
  async (_ownerCase, userId, markDoneCount) => {
    await renderPane({...ownedOpenTask, userId})
    expect(markDoneButtons()).toHaveLength(markDoneCount)
    if (markDoneCount) {
      expect(markDoneButtons()[0]!.getAttribute('data-mark-done')).toBe('task1 notification1')
    }
    expect(links().map(({textContent}) => textContent)).toEqual(['Open Beta’s tasks'])
    expect(links()[0]!.getAttribute('href')).toBe('/team/team1/tasks')
    expect(resolvedLine()).toBeNull()
  }
)

test('keeps the full Open label in the pane, wrapping it rather than running off', async () => {
  await renderPane(ownedOpenTask)
  expect(links()[0]!.textContent).toBe('Open Beta’s tasks')
  expect(links()[0]!.className).toContain('whitespace-normal')
  await act(async () => showTask({...ownedOpenTask, status: 'done'}))
  expect(links()[0]!.textContent).toBe('Open Beta’s tasks')
  expect(links()[0]!.className).toContain('whitespace-normal')
})

test('lists Open before Mark done', async () => {
  await renderPane(ownedOpenTask)
  const [openLink] = links()
  expect(
    openLink!.compareDocumentPosition(markDoneButtons()[0]!) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy()
})

test('an archived task offers only Open', async () => {
  await renderPane({...ownedOpenTask, tags: ['archived']})
  expect(markDoneButtons()).toHaveLength(0)
  expect(links()).toHaveLength(1)
  expect(links()[0]!.getAttribute('href')).toBe('/team/team1/archive')
})

test('resolves when the task becomes done, keeping one Open link', async () => {
  await renderPane(ownedOpenTask)
  await act(async () => showTask({...ownedOpenTask, status: 'done'}))
  expect(resolvedLine()!.textContent).toBe('Marked done')
  expect(markDoneButtons()).toHaveLength(0)
  expect(links().map(({textContent}) => textContent)).toEqual(['Open Beta’s tasks'])
  expect(links()[0]!.getAttribute('href')).toBe('/team/team1/tasks')
  expect(taskCard()).not.toBeNull()
})

test('a done task someone else owns shows one Open link too', async () => {
  await renderPane({...ownedOpenTask, userId: 'user2', status: 'done'})
  expect(resolvedLine()!.textContent).toBe('Marked done')
  expect(links()).toHaveLength(1)
  expect(markDoneButtons()).toHaveLength(0)
})

test('moves focus to the resolved line after Mark done, with Open next', async () => {
  await renderPane(ownedOpenTask)
  const markDoneButton = markDoneButtons()[0] as HTMLButtonElement
  act(() => markDoneButton.focus())
  expect(document.activeElement).toBe(markDoneButton)
  await act(async () => showTask({...ownedOpenTask, status: 'done'}))
  expect(markDoneButton.isConnected).toBe(false)
  expect(document.activeElement).toBe(resolvedLine())
  expect(
    resolvedLine()!.compareDocumentPosition(links()[0]!) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy()
})

test('after a refused Mark done, Mark done comes back with focus on it', async () => {
  await renderPane(ownedOpenTask)
  act(() => (markDoneButtons()[0] as HTMLButtonElement).focus())
  await act(async () => showTask({...ownedOpenTask, status: 'done'}))
  expect(document.activeElement).toBe(resolvedLine())
  await act(async () => showTask(ownedOpenTask))
  expect(resolvedLine()).toBeNull()
  expect(markDoneButtons()).toHaveLength(1)
  expect(document.activeElement).toBe(markDoneButtons()[0])
})

test('a private or moved task shows only the muted card', async () => {
  await renderPane(null)
  const taskSection = container.querySelector('section')!
  expect(taskSection.querySelector('h3')!.textContent).toBe('Task')
  expect(taskSection.textContent).toBe(`Task${mutedCardText}`)
  expect(taskCard()).toBeNull()
  expect(createdInNote()).toBeNull()
  expect(container.querySelector('a, button')).toBeNull()
  expect(resolvedLine()).toBeNull()
})

test('shows the muted card once the viewer deletes the task here', async () => {
  await renderPane(ownedOpenTask)
  await act(async () => mockDeleteTaskHere())
  const storedNotification = mockAtmosphere.getStore().getSource().get('notification1')
  expect(storedNotification?.task).toBeNull()
  expect(mockAtmosphere.getStore().getSource().get('task1')?.status).toBe('active')
  await act(async () => showTask(null))
  expect(container.querySelector('section')!.textContent).toBe(`Task${mutedCardText}`)
  expect(taskCard()).toBeNull()
  expect(createdInNote()).toBeNull()
  expect(container.querySelector('a, button')).toBeNull()
})

test('passes the task to Created in, after the Task section', async () => {
  await renderPane(ownedOpenTask)
  expect(createdInNote()!.getAttribute('data-created-in')).toBe('task1')
  expect(container.querySelector('section')!.contains(createdInNote())).toBe(false)
  expect(
    container.querySelector('section')!.compareDocumentPosition(createdInNote()!) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy()
})
