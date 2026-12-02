import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/core'
import {MotionGlobalConfig} from 'motion/react'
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
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NewSupportThreadDialog from '../NewSupportThreadDialog'

MotionGlobalConfig.skipAnimations = true

const mockNavigate = jest.fn()
const mockEmit = jest.fn()
let mockAtmosphere: Environment | undefined

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))

const newThreadId = 'supportThread:new'
const acme = {id: 'org1', name: 'Acme', activeDomain: 'acme.co', approvedDomains: []}
const acmePreview = (billingLeaderNames: string[]) => ({
  viewer: {
    id: 'viewer',
    organization: {
      id: 'org1',
      name: 'Acme',
      tier: 'starter',
      billingTier: 'starter',
      billingLeaders: billingLeaderNames.map((preferredName) => ({
        id: `orgUser:${preferredName}`,
        user: {id: preferredName, preferredName}
      }))
    }
  }
})
const createdThread = {
  createSupportThread: {
    thread: {
      id: newThreadId,
      subject: 'Hello',
      status: 'open',
      isStaffStarted: true,
      lastMessageAt: '2026-11-30T14:40:00.000Z',
      organization: {
        id: 'org1',
        name: 'Acme',
        picture: null,
        tier: 'starter',
        billingTier: 'starter'
      },
      startedBy: {name: 'Maya'},
      lastMessage: {id: 'message', author: {isStaff: true}}
    },
    user: {id: 'viewer', supportInbox: {openCount: 1, waitingOnUsCount: 0}}
  }
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  jest.useFakeTimers({doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate']})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  jest.useRealTimers()
  jest.clearAllMocks()
})

const renderDialog = (billingLeaderNames: string[], sendResults: Array<() => GraphQLResponse>) => {
  const fetchFn = jest.fn(async ({name}: RequestParameters, _variables: Variables) => {
    if (name === 'NewSupportThreadOrgSearchQuery') {
      return {data: {viewer: {id: 'viewer', supportOrganizations: [acme]}}}
    }
    if (name === 'NewSupportThreadOrgPreviewQuery') return {data: acmePreview(billingLeaderNames)}
    return sendResults.shift()!()
  })
  const environment = new Environment({
    network: Network.create(fetchFn),
    store: new Store(new RecordSource())
  })
  mockAtmosphere = Object.assign(environment, {retries: new Set(), eventEmitter: {emit: mockEmit}})
  const onClose = jest.fn()
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <TooltipProvider>
          <NewSupportThreadDialog isOpen onClose={onClose} />
        </TooltipProvider>
      </RelayEnvironmentProvider>
    )
  })
  return {fetchFn, onClose}
}

const settle = () => act(async () => {})
const findButton = (label: string) =>
  Array.from(document.body.querySelectorAll('button')).find(
    ({textContent}) => textContent === label
  )!
const searchFor = async (text: string) => {
  const searchBox = document.body.querySelector('input[type="search"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(happyWindow.HTMLInputElement.prototype, 'value')!.set!.call(
      searchBox,
      text
    )
    searchBox.dispatchEvent(new Event('input', {bubbles: true}))
  })
  await act(async () => jest.advanceTimersByTime(500))
  await settle()
}
const pickAcme = async () => {
  await act(async () => findButton('Acmeacme.co · org1').click())
  await settle()
}
const editor = () =>
  (document.body.querySelector('.ProseMirror') as HTMLElement & {editor: Editor}).editor

test('Send waits for a billing leader and a message, keeps the text when it fails, and opens the sent thread', async () => {
  const {fetchFn, onClose} = renderDialog(
    ['Ana', 'Bo'],
    [
      () => {
        throw new Error('Slow down')
      },
      () => ({data: createdThread})
    ]
  )
  expect(findButton('Send').disabled).toBe(true)
  await searchFor('acme')
  await pickAcme()
  expect(document.body.textContent).toContain('Acme · Starter')
  expect(document.body.textContent).toContain('Goes to every billing leader: Ana and Bo')
  expect(findButton('Send').disabled).toBe(true)

  act(() => editor().commands.insertContent('Hello'))
  expect(findButton('Send').disabled).toBe(false)
  await act(async () => findButton('Send').click())
  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'Slow down'})
  )
  expect(editor().getText()).toBe('Hello')
  expect(onClose).not.toHaveBeenCalled()

  await act(async () => findButton('Send').click())
  expect(fetchFn.mock.calls.at(-1)![1]).toEqual({
    orgId: 'org1',
    content: expect.stringContaining('Hello'),
    isStaffStarted: true
  })
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(mockNavigate).toHaveBeenCalledWith({
    to: '/admin/support/$threadId',
    params: {threadId: newThreadId},
    search: true
  })
})

test('an organization without billing leaders, or a changed search, leaves nothing to send to', async () => {
  renderDialog([], [])
  await searchFor('acme')
  await pickAcme()
  act(() => editor().commands.insertContent('Hello'))
  expect(document.body.textContent).toContain('Acme has no billing leaders to write to.')
  expect(findButton('Send').disabled).toBe(true)

  await searchFor('acme co')
  expect(document.body.textContent).not.toContain('Acme · Starter')
  expect(findButton('Acmeacme.co · org1').getAttribute('aria-pressed')).toBe('false')
  expect(findButton('Send').disabled).toBe(true)
})
