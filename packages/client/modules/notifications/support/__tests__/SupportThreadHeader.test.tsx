import '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {SupportThreadHeader_thread$key} from '../../../../__generated__/SupportThreadHeader_thread.graphql'
import setUpPaneInRouter from '../../pane/__tests__/setUpPaneInRouter'
import SupportThreadHeader from '../SupportThreadHeader'

const mockExecuteStatus = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))
jest.mock('../../../../mutations/useSetSupportThreadStatusMutation', () => ({
  __esModule: true,
  default: () => [mockExecuteStatus, false]
}))

const frozenNow = new Date('2026-12-08T12:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

const jordan = {name: 'Jordan', isStaff: false}
const maya = {name: 'Maya', isStaff: true}
const openThread = {
  id: 'supportThread:open',
  status: 'open',
  subject: 'Billing question',
  resolvedAt: null,
  isStaffOnline: true,
  members: [jordan, maya],
  typingAuthors: [] as {isStaff: boolean}[]
}
const resolvedThread = {
  ...openThread,
  status: 'resolved',
  isStaffOnline: false,
  resolvedAt: '2026-10-01T08:30:00'
}

const renderHeader = (thread: object) =>
  renderPaneInRouter(
    <SupportThreadHeader thread={thread as unknown as SupportThreadHeader_thread$key} />
  )

const heading = () => container.querySelector('h2')!
const subline = () => heading().nextElementSibling!
const statusButton = () => container.querySelector('button')

beforeEach(() => {
  mockExecuteStatus.mockClear()
})

test('an open thread with Maya online reads Parabol Support, Maya is online · usually replies in a few minutes, Open and Mark resolved', async () => {
  await renderHeader(openThread)
  expect(heading().textContent).toBe('Parabol Support')
  expect(subline().textContent).toBe('Maya is online · usually replies in a few minutes')
  expect(container.textContent).toContain('Open')
  expect(statusButton()!.textContent).toBe('Mark resolved')
})

test('offline reads Parabol Support usually replies in under 24 hours', async () => {
  await renderHeader({...openThread, isStaffOnline: false})
  expect(subline().textContent).toBe('Parabol Support usually replies in under 24 hours')
  expect(subline().querySelector('[aria-hidden="true"]')).toBeNull()
})

test('staff typing counts as online', async () => {
  await renderHeader({...openThread, isStaffOnline: false, typingAuthors: [{isStaff: true}]})
  expect(subline().textContent).toBe('Maya is online · usually replies in a few minutes')
})

test('with no staff member yet it reads Parabol Support usually replies in under 24 hours, even while staff are online', async () => {
  await renderHeader({...openThread, members: [jordan]})
  expect(subline().textContent).toBe('Parabol Support usually replies in under 24 hours')
})

test('a resolved thread reads its subject, With Parabol Support · resolved Oct 1, and Resolved with no button', async () => {
  await renderHeader(resolvedThread)
  expect(heading().textContent).toBe('Billing question')
  expect(subline().textContent).toBe('With Parabol Support · resolved Oct 1')
  expect(container.textContent).toContain('Resolved')
  expect(container.textContent).not.toContain('Open')
  expect(statusButton()).toBeNull()
})

test('Mark resolved sends status resolved', async () => {
  await renderHeader(openThread)
  statusButton()!.click()
  expect(mockExecuteStatus).toHaveBeenCalledTimes(1)
  expect(mockExecuteStatus.mock.calls[0]![0]).toEqual({
    variables: {threadId: 'supportThread:open', status: 'resolved'}
  })
})

test('the header’s online dot is hidden from screen readers and the words say who is online', async () => {
  await renderHeader(openThread)
  const onlineDot = subline().firstElementChild!
  expect(onlineDot.getAttribute('aria-hidden')).toBe('true')
  expect(onlineDot.textContent).toBe('')
  expect(onlineDot.classList.contains('bg-grass-700')).toBe(true)
  expect(subline().textContent).toContain('Maya is online')
})
