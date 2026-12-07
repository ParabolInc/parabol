import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import doneTaskPayload from '../../../../mutations/__tests__/doneTaskPayload'
import {updateTaskTaskUpdater} from '../../../../mutations/UpdateTaskMutation'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError, {type GraphQLErrorCode} from '../../../../utils/relay/GraphQLServerError'
import TaskMarkDoneButton from '../TaskMarkDoneButton'

const mockEmit = jest.fn()
const mockSetNotificationStatus = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../../__generated__/useUpdateTaskMutation.graphql').default
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))
jest.mock('../../../../mutations/UpdateTaskMutation', () => {
  const legacyUpdateTaskModule = jest.requireActual('../../../../mutations/UpdateTaskMutation')
  return {
    __esModule: true,
    ...legacyUpdateTaskModule,
    updateTaskTaskUpdater: jest.fn(legacyUpdateTaskModule.updateTaskTaskUpdater)
  }
})

let root: Root
let container: HTMLElement
let environment: Environment
let sentVariables: Variables[]
let answerUpdate: (response: GraphQLResponse) => void
let refuseUpdate: (error: Error) => void

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
  mockSetNotificationStatus.mockClear()
  jest.mocked(updateTaskTaskUpdater).mockClear()
  sentVariables = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  environment = new Environment({
    network: Network.create((_request, variables) =>
      Observable.create<GraphQLResponse>((sink) => {
        sentVariables.push(variables)
        answerUpdate = (response) => {
          sink.next(response)
          sink.complete()
        }
        refuseUpdate = (error) => sink.error(error)
      })
    ),
    store: new Store(
      new RecordSource({
        task1: {__id: 'task1', __typename: 'Task', id: 'task1', status: 'active'}
      })
    )
  })
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TaskMarkDoneButton taskId='task1' notificationId='notification1' />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const markDoneButton = () => container.querySelector('button')!
const clickMarkDone = async () => {
  await act(async () => markDoneButton().click())
}
const storedTaskStatus = () => environment.getStore().getSource().get('task1')?.status
const serverRefusal = (code: GraphQLErrorCode, message: string) =>
  new GraphQLServerError([{name: 'GraphQLError', message, extensions: {code}}])

test('marks the task done, then the notification clicked once the update succeeds', async () => {
  expect(markDoneButton().textContent).toBe('Mark done')
  await clickMarkDone()
  expect(sentVariables).toEqual([{updatedTask: {id: 'task1', status: 'done'}, area: 'userDash'}])
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  expect(storedTaskStatus()).toBe('done')
  await act(async () => answerUpdate({data: doneTaskPayload}))
  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus).toHaveBeenCalledWith({
    variables: {notificationId: 'notification1', status: 'CLICKED'}
  })
  expect(storedTaskStatus()).toBe('done')
  expect(updateTaskTaskUpdater).toHaveBeenCalledTimes(1)
  const [updatedPayload, {atmosphere: updaterAtmosphere, store: updaterStore}] =
    jest.mocked(updateTaskTaskUpdater).mock.calls[0]!
  expect(updatedPayload.getType()).toBe('UpdateTaskPayload')
  expect(updatedPayload.getLinkedRecord('task')?.getDataID()).toBe('task1')
  expect(updaterStore.getRootField('updateTask')?.getDataID()).toBe(updatedPayload.getDataID())
  expect(updaterAtmosphere.eventEmitter.emit).toBe(mockEmit)
  expect(mockEmit).not.toHaveBeenCalled()
})

test('hands its button to the ref it is given', async () => {
  const markDoneButtonRef = createRef<HTMLButtonElement>()
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TaskMarkDoneButton
          taskId='task1'
          notificationId='notification1'
          buttonRef={markDoneButtonRef}
        />
      </RelayEnvironmentProvider>
    )
  )
  expect(markDoneButtonRef.current).toBe(markDoneButton())
})

test('waits while marking', async () => {
  expect(markDoneButton().getAttribute('aria-disabled')).toBe('false')
  await clickMarkDone()
  expect(markDoneButton().getAttribute('aria-disabled')).toBe('true')
  expect(markDoneButton().disabled).toBe(false)
  expect(markDoneButton().className).toContain('aria-disabled:opacity-50')
  expect(markDoneButton().className).toContain('aria-disabled:focus-visible:opacity-100')
  await clickMarkDone()
  expect(sentVariables).toHaveLength(1)
  await act(async () => answerUpdate({data: doneTaskPayload}))
  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
  expect(markDoneButton().getAttribute('aria-disabled')).toBe('false')
})

test.each<[GraphQLErrorCode, string]>([
  ['NOT_FOUND', 'Permission lookup failed on tasks for task1'],
  ['FORBIDDEN', 'Viewer is not on team']
])(
  "says the task is gone when the server can't find it or won't allow it (%s)",
  async (code, serverMessage) => {
    act(() => markDoneButton().focus())
    await clickMarkDone()
    await act(async () => refuseUpdate(serverRefusal(code, serverMessage)))
    expect(mockEmit).toHaveBeenCalledTimes(1)
    expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
      key: 'updateTaskError',
      message: 'This task was deleted or is private',
      autoDismiss: 5
    })
    expect(mockSetNotificationStatus).not.toHaveBeenCalled()
    expect(storedTaskStatus()).toBe('active')
    expect(updateTaskTaskUpdater).not.toHaveBeenCalled()
    expect(markDoneButton().getAttribute('aria-disabled')).toBe('false')
    expect(document.activeElement).toBe(markDoneButton())
  }
)

test.each([
  [
    'a server refusal with another code',
    serverRefusal('INTERNAL_SERVER_ERROR', 'Could not update the task')
  ],
  ['a failed request', new Error('Failed to fetch')]
])('passes on any other refusal as the server words it (%s)', async (_caseName, refusal) => {
  await clickMarkDone()
  await act(async () => refuseUpdate(refusal))
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'updateTaskError',
    message: refusal.message,
    autoDismiss: 5
  })
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  expect(markDoneButton().getAttribute('aria-disabled')).toBe('false')
})
