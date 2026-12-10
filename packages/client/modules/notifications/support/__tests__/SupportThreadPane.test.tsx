import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RelayEnvironmentProvider} from 'react-relay'
import {Environment, Network, RecordSource, Store} from 'relay-runtime'
import type {SupportThreadPane_thread$key} from '../../../../__generated__/SupportThreadPane_thread.graphql'
import {plaintextToTipTap} from '../../../../shared/tiptap/plaintextToTipTap'
import setUpPaneInRouter from '../../pane/__tests__/setUpPaneInRouter'
import SupportThreadPane from '../SupportThreadPane'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))
jest.mock('../../../../mutations/useSetSupportThreadStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))

const frozenNow = new Date('2026-12-08T12:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

const viewerId = 'user-jordan'
const jordan = {
  userId: viewerId,
  name: 'Jordan',
  picture: 'https://parabol.test/jo.png',
  isStaff: false
}
const maya = {userId: null, name: 'Maya', picture: 'https://parabol.test/mark.png', isStaff: true}
const makeMessage = (id: string, author: object, text: string, isInternal = false) => ({
  id,
  isInternal,
  createdAt: '2026-12-08T09:05:00',
  content: JSON.stringify(plaintextToTipTap(text)),
  author
})
const openThread = {
  id: 'supportThread:open',
  status: 'open',
  subject: 'Billing question',
  resolvedAt: null,
  resolvedBy: null,
  isStaffOnline: false,
  organization: {id: 'org-acme', name: 'Acme'},
  members: [jordan, maya],
  typingAuthors: [],
  messages: [
    makeMessage('m1', jordan, 'Can we get 2 more weeks?'),
    makeMessage('m2', maya, 'Done. Your trial is extended.')
  ]
}
const resolvedThread = {
  ...openThread,
  status: 'resolved',
  resolvedAt: '2026-10-01T08:30:00',
  resolvedBy: {userId: null, name: 'Maya'}
}

const paneEnvironment = new Environment({
  network: Network.create(() => ({data: {}})),
  store: new Store(new RecordSource())
})

const renderPane = (thread: object) =>
  renderPaneInRouter(
    <RelayEnvironmentProvider environment={paneEnvironment}>
      <SupportThreadPane
        thread={thread as unknown as SupportThreadPane_thread$key}
        viewerId={viewerId}
      />
    </RelayEnvironmentProvider>
  )

const resolvedLine = () =>
  Array.from(container.querySelectorAll('p')).find(({textContent}) =>
    textContent!.includes('marked this resolved')
  )

test('the see line names the org', async () => {
  await renderPane(openThread)
  expect(container.querySelector('[role="note"]')!.textContent).toBe(
    "Parabol Support can see your name and email, and Acme's name, plan and the people in this thread."
  )
})

test('the people line reads You and Maya from Parabol', async () => {
  await renderPane(openThread)
  expect(container.textContent).toContain('You and Maya from Parabol')
})

test('the messages read in order, with the viewer’s own as You', async () => {
  await renderPane(openThread)
  const text = container.textContent!
  expect(text).toContain('Can we get 2 more weeks?')
  expect(text).toContain('Done. Your trial is extended.')
  expect(text.indexOf('Can we get 2 more weeks?')).toBeLessThan(
    text.indexOf('Done. Your trial is extended.')
  )
  expect(text).toContain('You9:05 AM')
})

test('a superuser who is also a customer in the thread never sees an internal note here', async () => {
  await renderPane({
    ...openThread,
    messages: [
      ...openThread.messages,
      makeMessage('m3', maya, 'Their card expired last week', true)
    ]
  })
  expect(container.textContent).not.toContain('Their card expired last week')
  expect(container.textContent).not.toContain('Internal note')
  expect(container.textContent).toContain('Done. Your trial is extended.')
})

test('an open thread has no resolved line', async () => {
  await renderPane(openThread)
  expect(resolvedLine()).toBeUndefined()
})

test('the resolved line reads Maya marked this resolved · Oct 1', async () => {
  await renderPane(resolvedThread)
  expect(resolvedLine()!.textContent).toBe('Maya marked this resolved · Oct 1')
})

test('the resolved line reads You marked this resolved · Oct 1 for the viewer', async () => {
  await renderPane({...resolvedThread, resolvedBy: {userId: viewerId, name: 'Jordan'}})
  expect(resolvedLine()!.textContent).toBe('You marked this resolved · Oct 1')
})
