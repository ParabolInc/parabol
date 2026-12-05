import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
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
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'
import useUpdateTaskMutation from '../useUpdateTaskMutation'

const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => jest.requireActual('../../__generated__/useUpdateTaskMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

const markDoneVariables = {
  updatedTask: {id: 'task1', status: 'done' as const},
  area: 'userDash' as const
}
const doneTaskPayload = {
  updateTask: {
    task: {
      id: 'task1',
      content: '{"type":"doc","content":[]}',
      plaintextContent: 'Ship the pane',
      title: 'Ship the pane',
      createdAt: '2026-12-04T09:00:00.000Z',
      createdBy: 'user1',
      createdByUser: {id: 'user1', preferredName: 'Jo'},
      dueDate: null,
      integration: null,
      meetingId: null,
      sortOrder: 1,
      status: 'done',
      tags: [],
      discussionId: null,
      threadSortOrder: null,
      threadParentId: null,
      updatedAt: '2026-12-05T10:00:00.000Z',
      userId: 'user1',
      teamId: 'team1',
      team: {id: 'team1', name: 'Gamma'},
      user: {id: 'user1', preferredName: 'Jo', picture: 'https://parabol.test/jo.png'},
      editors: []
    },
    addedNotification: null,
    privatizedTaskId: null
  }
}
const viewerNotOnTeam = () =>
  new GraphQLServerError([
    {name: 'GraphQLError', message: 'Viewer is not on team', extensions: {code: 'FORBIDDEN'}}
  ])

let root: Root
let container: HTMLElement
let environment: Environment
let sentVariables: Variables[]
let answerUpdate: (response: GraphQLResponse) => void
let refuseUpdate: (error: Error) => void
let executeUpdate: ReturnType<typeof useUpdateTaskMutation>[0]

const UpdateTaskProbe = () => {
  ;[executeUpdate] = useUpdateTaskMutation()
  return null
}

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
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
        <UpdateTaskProbe />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const storedTaskStatus = () => environment.getStore().getSource().get('task1')?.status

test('marks the task done at once and keeps the server’s answer', async () => {
  await act(async () => {
    executeUpdate({variables: markDoneVariables})
  })
  expect(storedTaskStatus()).toBe('done')
  await act(async () => answerUpdate({data: doneTaskPayload}))
  expect(storedTaskStatus()).toBe('done')
  expect(mockEmit).not.toHaveBeenCalled()
})

test('sends the status menu’s variables', async () => {
  await act(async () => {
    executeUpdate({variables: markDoneVariables})
  })
  expect(sentVariables).toEqual([markDoneVariables])
})

test('snacks the server’s refusal', async () => {
  await act(async () => {
    executeUpdate({variables: markDoneVariables})
  })
  await act(async () => refuseUpdate(viewerNotOnTeam()))
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'updateTaskError',
    message: 'Viewer is not on team',
    autoDismiss: 5
  })
})

test('rolls the status back when the server refuses', async () => {
  await act(async () => {
    executeUpdate({variables: markDoneVariables})
  })
  await act(async () => refuseUpdate(viewerNotOnTeam()))
  expect(storedTaskStatus()).toBe('active')
})

test('lets the caller replace the handlers', async () => {
  const callerOnError = jest.fn()
  await act(async () => {
    executeUpdate({variables: markDoneVariables, onError: callerOnError})
  })
  const refusal = viewerNotOnTeam()
  await act(async () => refuseUpdate(refusal))
  expect(callerOnError).toHaveBeenCalledWith(refusal)
  expect(mockEmit).not.toHaveBeenCalled()
})
