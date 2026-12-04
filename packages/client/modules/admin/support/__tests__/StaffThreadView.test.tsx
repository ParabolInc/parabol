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
jest.mock('../StaffReplyBox', () => ({__esModule: true, default: () => null}))

const threadTypedInBy = (typingAuthors: {name: string}[]) => ({
  viewer: {
    id: 'v',
    supportThread: {
      id: 't',
      status: 'open',
      isStaffStarted: false,
      organization: {id: 'o', name: 'Acme', tier: 'team', billingTier: 'team', picture: null},
      startedBy: {name: 'Ana', email: 'ana@acme.co', orgRole: null},
      members: [],
      typingAuthors,
      messages: [
        {
          id: 'm1',
          isInternal: false,
          createdAt: new Date(2026, 11, 4, 9, 5).toISOString(),
          content: JSON.stringify(plaintextToTipTap('Can you check our invoice?')),
          author: {name: 'Ana', picture: 'https://parabol.test/ana.png', isStaff: false}
        }
      ]
    }
  }
})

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

const renderThreadView = (typingAuthors: {name: string}[]) => {
  const environment = new Environment({
    network: Network.create(() => ({data: threadTypedInBy(typingAuthors)})),
    store: new Store(new RecordSource())
  })
  const queryRef = loadQuery<StaffThreadViewQuery>(environment, staffThreadViewQuery, {
    threadId: 't'
  })
  act(() => {
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <StaffThreadView queryRef={queryRef} />
      </RelayEnvironmentProvider>
    )
  })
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
