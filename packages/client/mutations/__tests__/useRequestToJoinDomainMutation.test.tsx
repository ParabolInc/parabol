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
  type RecordSourceSelectorProxy,
  Store,
  type Variables
} from 'relay-runtime'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../utils/relay/GraphQLServerError'
import useRequestToJoinDomainMutation from '../useRequestToJoinDomainMutation'

const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../__generated__/useRequestToJoinDomainMutation.graphql').default
}))
jest.mock('../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

const requestToJoinDomainResponse = {data: {requestToJoinDomain: {success: true}}}
const noRelevantOrganizations = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: 'No relevant organizations in the domain were found',
      extensions: {code: 'NOT_FOUND'}
    }
  ])

let root: Root
let container: HTMLElement
let environment: Environment
let consoleError: jest.SpyInstance
let sentVariables: Variables[]
let answerRequest: (response: GraphQLResponse) => void
let refuseRequest: (error: Error) => void
let executeRequest: ReturnType<typeof useRequestToJoinDomainMutation>[0]
let isRequesting: boolean

const RequestToJoinDomainProbe = () => {
  ;[executeRequest, isRequesting] = useRequestToJoinDomainMutation()
  return null
}

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  sentVariables = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  environment = new Environment({
    network: Network.create((_request, variables) =>
      Observable.create<GraphQLResponse>((sink) => {
        sentVariables.push(variables)
        answerRequest = (response) => {
          sink.next(response)
          sink.complete()
        }
        refuseRequest = (error) => sink.error(error)
      })
    ),
    store: new Store(
      new RecordSource({
        'client:root': {__id: 'client:root', __typename: '__Root'}
      })
    )
  })
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <RequestToJoinDomainProbe />
      </RelayEnvironmentProvider>
    )
  )
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

test('asks to join with no variables and snacks nothing on success', async () => {
  await act(async () => {
    executeRequest({variables: {}})
  })
  expect(sentVariables).toEqual([{}])
  await act(async () => answerRequest(requestToJoinDomainResponse))
  expect(mockEmit).not.toHaveBeenCalled()
})

test('reports that it is submitting until the server answers', async () => {
  expect(isRequesting).toBe(false)
  await act(async () => {
    executeRequest({variables: {}})
  })
  expect(isRequesting).toBe(true)
  await act(async () => answerRequest(requestToJoinDomainResponse))
  expect(isRequesting).toBe(false)
})

test("runs the caller's updater only on success", async () => {
  const successesSeen: unknown[] = []
  const updater = jest.fn((store: RecordSourceSelectorProxy) => {
    successesSeen.push(store.getRootField('requestToJoinDomain')?.getValue('success'))
  })
  await act(async () => {
    executeRequest({variables: {}, updater})
  })
  await act(async () => refuseRequest(noRelevantOrganizations()))
  expect(updater).not.toHaveBeenCalled()
  await act(async () => {
    executeRequest({variables: {}, updater})
  })
  await act(async () => answerRequest(requestToJoinDomainResponse))
  expect(updater).toHaveBeenCalledTimes(1)
  expect(successesSeen).toEqual([true])
})

test("snacks a refusal in the server's words", async () => {
  await act(async () => {
    executeRequest({variables: {}})
  })
  await act(async () => refuseRequest(noRelevantOrganizations()))
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'requestToJoinDomainError',
    message: 'No relevant organizations in the domain were found',
    autoDismiss: 5
  })
})

test('lets the caller replace the handlers', async () => {
  const callerOnError = jest.fn()
  await act(async () => {
    executeRequest({variables: {}, onError: callerOnError})
  })
  const refusal = noRelevantOrganizations()
  await act(async () => refuseRequest(refusal))
  expect(callerOnError).toHaveBeenCalledWith(refusal)
  expect(mockEmit).not.toHaveBeenCalled()
})
