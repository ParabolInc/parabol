import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  createOperationDescriptor,
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import NotificationsRouteQuery from '../../../__generated__/NotificationsRouteQuery.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../../utils/relay/GraphQLServerError'
import type {NotificationContent} from '../content/NotificationContent'
import PromptToJoinOrgContent from '../content/PromptToJoinOrgContent'

const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

const promptFragmentRef = {
  __id: 'notification1',
  __fragments: {PromptToJoinOrgContent_notification: {}},
  __fragmentOwner: createOperationDescriptor(NotificationsRouteQuery, {
    first: 500,
    readAfter: '2026-11-05T00:00:00'
  }).request
}

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance
let renderedContents: NotificationContent[]
let sentVariables: Variables[]
let answerRequest: (response: GraphQLResponse) => void
let refuseRequest: (error: Error) => void

const getLatestContent = () => {
  const latestContent = renderedContents.at(-1)
  if (!latestContent) throw new Error('The prompt never rendered')
  return latestContent
}

const pressRequestToJoin = async (onRefused: () => void) => {
  const {action} = getLatestContent()
  if (!action || !('onAct' in action)) throw new Error('The prompt offers no Request to join')
  await act(async () => action.onAct(onRefused))
}

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(async () => {
  mockEmit.mockClear()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  renderedContents = []
  sentVariables = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  const environment = new Environment({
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
        'client:root': {__id: 'client:root', __typename: '__Root'},
        notification1: {
          __id: 'notification1',
          __typename: 'NotifyPromptToJoinOrg',
          id: 'notification1',
          activeDomain: 'acme.co',
          domainJoinRequest: null
        }
      })
    )
  })
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <PromptToJoinOrgContent notification={promptFragmentRef as never}>
          {(content) => {
            renderedContents.push(content)
            return null
          }}
        </PromptToJoinOrgContent>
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

test('reads Request sent through its fragment once the server takes the request', async () => {
  expect(getLatestContent().resolvedLabel).toBeUndefined()
  const onRefused = jest.fn()
  await pressRequestToJoin(onRefused)
  expect(sentVariables).toEqual([{}])
  expect(getLatestContent().resolvedLabel).toBeUndefined()
  await act(async () => answerRequest({data: {requestToJoinDomain: {success: true}}}))
  expect(getLatestContent().resolvedLabel).toBe('Request sent')
  expect(getLatestContent().resolvedSentence).toBe(
    'Request sent. A team lead at acme.co will review it.'
  )
  expect(onRefused).not.toHaveBeenCalled()
  expect(mockEmit).not.toHaveBeenCalled()
})

test('a refused request snacks once and leaves the prompt open', async () => {
  const onRefused = jest.fn()
  await pressRequestToJoin(onRefused)
  await act(async () =>
    refuseRequest(
      new GraphQLServerError([
        {
          name: 'GraphQLError',
          message: 'No relevant organizations in the domain were found',
          extensions: {code: 'NOT_FOUND'}
        }
      ])
    )
  )
  expect(getLatestContent().resolvedLabel).toBeUndefined()
  expect(onRefused).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'requestToJoinDomainError',
    message: 'No relevant organizations in the domain were found',
    autoDismiss: 5
  })
})
