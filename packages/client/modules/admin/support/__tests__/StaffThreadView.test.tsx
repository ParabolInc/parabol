import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {loadQuery, RelayEnvironmentProvider} from 'react-relay'
import {Environment, Network, RecordSource, Store} from 'relay-runtime'
import staffThreadViewQuery, {
  type StaffThreadViewQuery
} from '../../../../__generated__/StaffThreadViewQuery.graphql'
import {plaintextToTipTap} from '../../../../shared/tiptap/plaintextToTipTap'
import StaffThreadView from '../StaffThreadView'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('../StaffThreadHeader', () => ({__esModule: true, default: () => null}))
jest.mock('../OrgContextPanel', () => ({__esModule: true, default: () => null}))
jest.mock('../StaffReplyBox', () => ({
  __esModule: true,
  default: ({threadId}: {threadId: string}) => {
    jest.requireActual('react').useState(() => mockMountedReplyBoxThreadIds.push(threadId))
    return null
  }
}))

const mockMountedReplyBoxThreadIds: string[] = []

const threadTypedInBy = (threadId: string, typingAuthors: {name: string}[]) => ({
  viewer: {
    id: 'v',
    highestTier: 'starter',
    preferredName: 'Maya',
    picture: 'https://parabol.test/maya.png',
    supportThread: {
      id: threadId,
      status: 'open',
      isStaffStarted: false,
      organization: {id: 'o', name: 'Acme', tier: 'team', billingTier: 'team', picture: null},
      startedBy: {name: 'Ana', email: 'ana@acme.co', orgRole: null},
      members: [],
      typingAuthors,
      messages: [
        {
          id: `${threadId}:m1`,
          isInternal: false,
          createdAt: new Date(2026, 11, 4, 9, 5).toISOString(),
          editedAt: null,
          content: JSON.stringify(plaintextToTipTap('Can you check our invoice?')),
          author: {
            userId: null,
            name: 'Ana',
            picture: 'https://parabol.test/ana.png',
            isStaff: false
          }
        }
      ]
    }
  }
})

let root: Root
let container: HTMLElement

beforeEach(() => {
  mockMountedReplyBoxThreadIds.length = 0
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderThread = (environment: Environment, threadId: string) => {
  const queryRef = loadQuery<StaffThreadViewQuery>(environment, staffThreadViewQuery, {threadId})
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <StaffThreadView queryRef={queryRef} />
      </RelayEnvironmentProvider>
    )
  })
}

const renderThreadView = (typingAuthors: {name: string}[]) => {
  const environment = new Environment({
    network: Network.create((_operation, variables) => ({
      data: threadTypedInBy(String(variables.threadId), typingAuthors)
    })),
    store: new Store(new RecordSource())
  })
  renderThread(environment, 't')
  return environment
}

test('it shows who is typing under the newest message', () => {
  renderThreadView([{name: 'Ana'}])
  const threadText = container.textContent!
  expect(threadText).toContain('Ana is typing')
  expect(threadText.indexOf('Can you check our invoice?')).toBeLessThan(
    threadText.indexOf('Ana is typing')
  )
})

test('the line goes when nobody is typing any more', () => {
  const environment = renderThreadView([{name: 'Ana'}])
  expect(container.textContent).toContain('Ana is typing')
  act(() => {
    environment.commitUpdate((store) => {
      store.get('t')?.setLinkedRecords([], 'typingAuthors')
    })
  })
  expect(container.textContent).toContain('Can you check our invoice?')
  expect(container.textContent).not.toContain('typing')
})

test('switching threads mounts a new reply box, so the old thread stops typing', () => {
  const environment = renderThreadView([])
  renderThread(environment, 'u')
  expect(mockMountedReplyBoxThreadIds).toEqual(['t', 'u'])
})

test('the staff view lets the viewer edit only their own messages and still shows names, not "You"', () => {
  const staffReply = (id: string, text: string, userId: string, name: string) => ({
    id,
    isInternal: false,
    createdAt: new Date(2026, 11, 4, 9, 30).toISOString(),
    editedAt: null,
    content: JSON.stringify(plaintextToTipTap(text)),
    author: {userId, name, picture: 'https://parabol.test/staff.png', isStaff: true}
  })
  const {viewer} = threadTypedInBy('t', [])
  const messages = [
    ...viewer.supportThread.messages,
    staffReply('t:m2', 'We refunded it', 'v', 'Maya'),
    staffReply('t:m3', 'Anything else?', 'user-sam', 'Sam')
  ]
  const threadWithStaffReplies = {
    viewer: {...viewer, supportThread: {...viewer.supportThread, messages}}
  }
  const environment = new Environment({
    network: Network.create(() => ({data: threadWithStaffReplies})),
    store: new Store(new RecordSource())
  })
  renderThread(environment, 't')
  const authorNames = Array.from(
    container.querySelectorAll('span.font-semibold'),
    ({textContent}) => textContent
  )
  expect(authorNames).toEqual(['Ana', 'Maya', 'Sam'])
  const editableRows = Array.from(
    container.querySelectorAll('button[aria-label="Message actions"]'),
    (button) => button.closest('.group')!.textContent
  )
  expect(editableRows).toHaveLength(1)
  expect(editableRows[0]).toContain('We refunded it')
})
