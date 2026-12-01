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
    return null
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

test('a review reopened mid-run shows the run as picked and locked, labels its progress, and starts nothing new', () => {
  const endMeetingForRun = jest.fn(() => {
    const pendingEnd = makePendingEnd()
    pendingEnds.push(pendingEnd)
    return pendingEnd.promise
  })
  const runMeetings = [idleRunMeeting('first'), idleRunMeeting('second')]
  startIdleEndRun(runMeetings, endMeetingForRun, jest.fn())
  const startedRun = getIdleEndRun()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mountedRoot = root
  mountedContainer = container
  act(() => root.render(<IdleMeetingsReview teams={teams} />))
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
