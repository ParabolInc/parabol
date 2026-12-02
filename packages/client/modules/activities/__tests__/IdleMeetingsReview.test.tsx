import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {DAY} from '~/utils/date/relativeDate'
import IdleMeetingsReview from '../IdleMeetingsReview'
import {getIdleEndRun, startIdleEndRun} from '../idleEndRun'
import {idleRunMeeting, retroPhases} from './idleMeetingFixtures'
import {flushPromises, makePendingEnd} from './pendingEnds'

const mockEndMeeting = jest.fn()
const mockFetchQuery = jest.fn()
const mockTable: {props: {pickedIds: ReadonlySet<string>; isLocked: boolean} | null} = {
  props: null
}

jest.mock('~/hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'viewerA', eventEmitter: {emit: jest.fn()}})
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => jest.fn(),
  useLocation: ({select}: {select: (location: {state: object}) => unknown}) => select({state: {}})
}))
jest.mock('relay-runtime', () => ({
  ...jest.requireActual('relay-runtime'),
  fetchQuery: (...fetchArgs: unknown[]) => mockFetchQuery(...fetchArgs)
}))
jest.mock('../useEndMeetings', () => ({__esModule: true, default: () => mockEndMeeting}))
jest.mock('../IdleMeetingsHeader', () => ({__esModule: true, default: () => null}))
jest.mock('../IdleMeetingsTable', () => ({
  __esModule: true,
  default: (props: typeof mockTable.props) => {
    mockTable.props = props
    return jest.requireActual('react').createElement('div', {'data-testid': 'idle-table'})
  }
}))

const idleMeeting = (id: string) => ({
  id,
  name: `Retro ${id}`,
  meetingType: 'retrospective' as const,
  updatedAt: new Date(Date.now() - 40 * DAY).toISOString(),
  scheduledEndTime: null,
  facilitatorStageId: 'topic1',
  team: {id: 'alpha', name: 'Alpha'},
  phases: retroPhases(false),
  ' $fragmentSpreads': {IdleMeetingRow_meeting: true as const}
})
const teams = [
  {activeMeetings: [idleMeeting('first'), idleMeeting('second'), idleMeeting('third')]}
]

const pendingEnds: ReturnType<typeof makePendingEnd>[] = []

let mountedRoot: Root | null = null
let mountedContainer: HTMLElement | null = null

afterEach(async () => {
  act(() => mountedRoot?.unmount())
  mountedContainer?.remove()
  mountedRoot = null
  mountedContainer = null
  while (getIdleEndRun()) {
    await act(async () => {
      pendingEnds.forEach(({settle}) => settle('ended'))
      await flushPromises()
    })
  }
  pendingEnds.length = 0
  mockTable.props = null
  jest.resetAllMocks()
})

const mountReview = () => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mountedRoot = root
  mountedContainer = container
  act(() => root.render(<IdleMeetingsReview teams={teams} />))
  return container
}

test('a review reopened mid-run shows the run as picked and locked, labels its progress, and starts nothing new', () => {
  const endMeetingForRun = jest.fn(() => {
    const pendingEnd = makePendingEnd()
    pendingEnds.push(pendingEnd)
    return pendingEnd.promise
  })
  const runMeetings = [idleRunMeeting('first'), idleRunMeeting('second')]
  startIdleEndRun(runMeetings, endMeetingForRun, jest.fn())
  const startedRun = getIdleEndRun()
  const container = mountReview()
  expect(container.querySelector('[role="status"]')?.textContent).toBe('Ending 1 of 2…')
  expect(container.querySelector('[role="group"]')).toBeNull()
  expect(container.querySelectorAll('button')).toHaveLength(0)
  expect(mockTable.props?.isLocked).toBe(true)
  expect([...(mockTable.props?.pickedIds ?? [])]).toEqual(['first', 'second'])
  expect(document.activeElement).toBe(document.body)
  expect(getIdleEndRun()).toBe(startedRun)
  expect(endMeetingForRun).toHaveBeenCalledTimes(1)
  expect(mockEndMeeting).not.toHaveBeenCalled()
  expect(mockFetchQuery).not.toHaveBeenCalled()
})

const mouseDownOn = (target: EventTarget, detail: number) => {
  const mouseDownEvent = new MouseEvent('mousedown', {detail, bubbles: true, cancelable: true})
  act(() => {
    target.dispatchEvent(mouseDownEvent)
  })
  return mouseDownEvent
}

const findButton = (container: HTMLElement, label: string) =>
  [...container.querySelectorAll('button')].find(({textContent}) => textContent === label)!

const askToEnd = async () => {
  mockFetchQuery.mockReturnValue({toPromise: () => Promise.resolve()})
  mockEndMeeting.mockImplementation(() => {
    const pendingEnd = makePendingEnd()
    pendingEnds.push(pendingEnd)
    return pendingEnd.promise
  })
  const container = mountReview()
  await act(async () => findButton(container, 'End 3 meetings').click())
  return container
}

const confirmYes = (container: HTMLElement) =>
  act(async () => findButton(container, 'Yes, end 3 meetings').click())

test('lets the second mousedown of a double click through while the review is not asking or ending', () => {
  const container = mountReview()
  expect(mouseDownOn(container.querySelector('[role="status"]')!, 2).defaultPrevented).toBe(false)
})

test('cancels the second mousedown of a double click on End, which lands on Yes', async () => {
  const container = await askToEnd()
  const yesButton = findButton(container, 'Yes, end 3 meetings')
  expect(document.activeElement?.textContent).toBe('Cancel')
  expect(mouseDownOn(yesButton, 1).defaultPrevented).toBe(false)
  expect(mouseDownOn(yesButton, 2).defaultPrevented).toBe(true)
})

test('cancels the second mousedown of a double click on Yes, which lands on the progress', async () => {
  const container = await askToEnd()
  await confirmYes(container)
  const statusRegion = container.querySelector('[role="status"]')!
  expect(document.activeElement).toBe(statusRegion)
  expect(mouseDownOn(statusRegion, 1).defaultPrevented).toBe(false)
  expect(mouseDownOn(statusRegion, 2).defaultPrevented).toBe(true)
})

test('cancels the second mousedown of a double click on Yes that lands on the table below a shorter bar', async () => {
  const container = await askToEnd()
  await confirmYes(container)
  const table = container.querySelector('[data-testid="idle-table"]')!
  expect(mouseDownOn(table, 2).defaultPrevented).toBe(true)
})

test('stops cancelling the second mousedown of a double click once Cancel takes the review back to reviewing', async () => {
  const container = await askToEnd()
  const statusRegion = container.querySelector('[role="status"]')!
  expect(mouseDownOn(statusRegion, 2).defaultPrevented).toBe(true)
  await act(async () => findButton(container, 'Cancel').click())
  expect(mouseDownOn(statusRegion, 2).defaultPrevented).toBe(false)
})

test('lets a double click outside the review through while it asks and while it ends', async () => {
  const container = await askToEnd()
  expect(mouseDownOn(document.body, 2).defaultPrevented).toBe(false)
  await confirmYes(container)
  expect(mouseDownOn(document.body, 2).defaultPrevented).toBe(false)
})
