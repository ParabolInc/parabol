import '../../../../tiptap/extensions/__tests__/installHappyDom'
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
import SupportThreadStatusButton from '../SupportThreadStatusButton'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../../__generated__/useSetSupportThreadStatusMutation.graphql')
      .default
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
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

test('while the change is saving, the button keeps focus and a second press sends nothing', () => {
  const fetchFn = jest.fn(
    (_request: RequestParameters, _variables: Variables) => new Promise<GraphQLResponse>(() => {})
  )
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <SupportThreadStatusButton threadId='t' status='open' />
      </RelayEnvironmentProvider>
    )
  })
  const statusButton = container.querySelector('button')!
  statusButton.focus()
  act(() => statusButton.click())
  expect(statusButton.disabled).toBe(false)
  expect(statusButton.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(statusButton)
  act(() => statusButton.click())
  expect(fetchFn).toHaveBeenCalledTimes(1)
  expect(fetchFn.mock.calls[0]![1]).toEqual({threadId: 't', status: 'resolved'})
})
