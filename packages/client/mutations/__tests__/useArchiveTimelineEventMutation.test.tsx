import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  RecordSource,
  type RequestParameters,
  Store,
  type Variables
} from 'relay-runtime'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'
import useArchiveTimelineEventMutation from '../useArchiveTimelineEventMutation'
import getConnectionNodeIds from './getConnectionNodeIds'
import seedHistoryPage, {
  getTeamHistoryConnectionId,
  historyConnectionId,
  seededRetroEvent
} from './seedHistoryPage'

const mockAtmosphere = {eventEmitter: {emit: jest.fn()}}

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../__generated__/useArchiveTimelineEventMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))

const timelineEventId = seededRetroEvent.id
const teamHistoryConnectionId = getTeamHistoryConnectionId(seededRetroEvent.eventTeam.id)

const archivedResponse = {
  data: {
    archiveTimelineEvent: {
      timelineEvent: {
        __typename: seededRetroEvent.__typename,
        id: timelineEventId,
        isActive: false
      }
    }
  }
}

const refusal = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: 'Not allowed to archive this meeting',
      extensions: {code: 'FORBIDDEN'}
    }
  ])

let root: Root
let container: HTMLElement

beforeEach(() => {
  mockAtmosphere.eventEmitter.emit.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const setup = () => {
  const settlers: Array<{
    resolve: (response: GraphQLResponse) => void
    reject: (error: Error) => void
  }> = []
  const fetchFn = jest.fn(
    (_request: RequestParameters, _variables: Variables) =>
      new Promise<GraphQLResponse>((resolve, reject) => {
        settlers.push({resolve, reject})
      })
  )
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  seedHistoryPage(environment)
  seedHistoryPage(environment, seededRetroEvent.eventTeam.id)
  let execute: ReturnType<typeof useArchiveTimelineEventMutation>[0] | undefined
  let submitting = false
  const Probe = () => {
    ;[execute, submitting] = useArchiveTimelineEventMutation()
    return null
  }
  act(() =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <Probe />
      </RelayEnvironmentProvider>
    )
  )
  return {
    environment,
    execute: () => execute!,
    isSubmitting: () => submitting,
    fetchFn,
    respond: (response: GraphQLResponse) =>
      act(async () => {
        settlers.shift()!.resolve(response)
      }),
    refuse: (error: Error) =>
      act(async () => {
        settlers.shift()!.reject(error)
      })
  }
}

test('commits once with the id and takes the meeting out of History before the server answers', async () => {
  const {environment, execute, isSubmitting, fetchFn, respond} = setup()
  expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([timelineEventId])
  const onCompleted = jest.fn()

  await act(async () => {
    execute()({variables: {timelineEventId}, onCompleted})
  })

  expect(fetchFn).toHaveBeenCalledTimes(1)
  expect(fetchFn.mock.calls[0]![1]).toEqual({timelineEventId})
  expect(isSubmitting()).toBe(true)
  expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([])
  expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([])
  expect(onCompleted).not.toHaveBeenCalled()
  const readIsActive = () => environment.getStore().getSource().get(timelineEventId)?.isActive
  expect(readIsActive()).toBe(true)

  await respond(archivedResponse)

  expect(isSubmitting()).toBe(false)
  expect(onCompleted).toHaveBeenCalledTimes(1)
  expect(readIsActive()).toBe(false)
  expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([])
  expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([])
  expect(mockAtmosphere.eventEmitter.emit).not.toHaveBeenCalled()
})

test('a refused archive puts the meeting back in History and shows the error in a snackbar', async () => {
  const {environment, execute, refuse} = setup()
  const onCompleted = jest.fn()

  await act(async () => {
    execute()({variables: {timelineEventId}, onCompleted})
  })
  expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([])

  await refuse(refusal())

  expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([timelineEventId])
  expect(getConnectionNodeIds(environment, teamHistoryConnectionId)).toEqual([timelineEventId])
  expect(onCompleted).not.toHaveBeenCalled()
  expect(mockAtmosphere.eventEmitter.emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Not allowed to archive this meeting'})
  )
})

test("the caller's onError replaces the snackbar default", async () => {
  const {environment, execute, refuse} = setup()
  const onError = jest.fn()

  await act(async () => {
    execute()({variables: {timelineEventId}, onError})
  })
  await refuse(refusal())

  expect(onError).toHaveBeenCalledTimes(1)
  expect(mockAtmosphere.eventEmitter.emit).not.toHaveBeenCalled()
  expect(getConnectionNodeIds(environment, historyConnectionId)).toEqual([timelineEventId])
})
