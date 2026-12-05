import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NullableTask_task$key} from '../../../__generated__/NullableTask_task.graphql'
import NullableTask from '../NullableTask'

interface CapturedTaskCardProps {
  showStatusLabel?: boolean
  handleCardUpdate: () => void
}

const mockAtmosphere = {viewerId: 'user1'}
const mockDeleteTask = jest.fn()
let mockTaskCardProps: CapturedTaskCardProps

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../hooks/useAtmosphere', () => ({__esModule: true, default: () => mockAtmosphere}))
jest.mock('../../../hooks/useTaskChildFocus', () => ({
  __esModule: true,
  default: () => ({
    isTaskFocused: () => false,
    useTaskChild: jest.fn(),
    addTaskChild: jest.fn(),
    removeTaskChild: jest.fn()
  })
}))
jest.mock('../../../hooks/useTipTapTaskEditor', () => ({
  useTipTapTaskEditor: () => ({
    editor: {isEmpty: true, on: jest.fn(), off: jest.fn(), getJSON: jest.fn()}
  })
}))
jest.mock('../../../mutations/DeleteTaskMutation', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockDeleteTask(...args)
}))
jest.mock('../../../modules/taskCard/components/TaskCard/TaskCard', () => ({
  __esModule: true,
  default: (props: CapturedTaskCardProps) => {
    mockTaskCardProps = props
    return null
  }
}))

const emptiedTaskByViewer = {
  id: 'task1',
  content: '{}',
  createdBy: 'user1',
  createdByUser: {preferredName: 'Jordan'},
  editors: [],
  sortOrder: 0,
  status: 'active',
  tags: [],
  taskService: null,
  teamId: 'team1'
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  mockDeleteTask.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderTask = (optInProps: {showStatusLabel?: boolean; onDelete?: () => void} = {}) =>
  act(async () =>
    root.render(
      <NullableTask
        area='userDash'
        task={emptiedTaskByViewer as unknown as NullableTask_task$key}
        {...optInProps}
      />
    )
  )

const blurEmptiedCard = () => act(async () => mockTaskCardProps.handleCardUpdate())

test('passes the status word on', async () => {
  await renderTask()
  expect(mockTaskCardProps.showStatusLabel).toBeFalsy()
  await renderTask({showStatusLabel: true})
  expect(mockTaskCardProps.showStatusLabel).toBe(true)
})

test('tells its owner when it deletes an emptied card', async () => {
  const onDelete = jest.fn()
  await renderTask({onDelete})
  await blurEmptiedCard()
  expect(onDelete).toHaveBeenCalledTimes(1)
  expect(mockDeleteTask).toHaveBeenCalledTimes(1)
  expect(mockDeleteTask).toHaveBeenCalledWith(mockAtmosphere, {taskId: 'task1'})
  expect(onDelete.mock.invocationCallOrder[0]).toBeLessThan(
    mockDeleteTask.mock.invocationCallOrder[0]!
  )
})

test('deletes an emptied card as before when nobody asks', async () => {
  await renderTask()
  await blurEmptiedCard()
  expect(mockDeleteTask).toHaveBeenCalledTimes(1)
  expect(mockDeleteTask).toHaveBeenCalledWith(mockAtmosphere, {taskId: 'task1'})
})
