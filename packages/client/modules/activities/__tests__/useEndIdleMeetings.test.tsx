import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import idleMeetingsRouteQuery from '~/__generated__/IdleMeetingsRouteQuery.graphql'
import {getIdleEndRun} from '../idleEndRun'
import useEndIdleMeetings, {
  GO_TO_ACTIVITIES_TIMEOUT_MS,
  type IdleEndStep
} from '../useEndIdleMeetings'
import {idleRunMeeting} from './idleMeetingFixtures'
import {flushPromises, makePendingEnd} from './pendingEnds'

const mockAtmosphere = {viewerId: 'viewerA', eventEmitter: {emit: jest.fn()}}
const mockNavigate = jest.fn()
const mockEndMeeting = jest.fn()
const mockFetchQuery = jest.fn()

jest.mock('~/hooks/useAtmosphere', () => ({__esModule: true, default: () => mockAtmosphere}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))
jest.mock('relay-runtime', () => ({
  ...jest.requireActual('relay-runtime'),
  fetchQuery: (...fetchArgs: unknown[]) => mockFetchQuery(...fetchArgs)
}))
jest.mock('../useEndMeetings', () => ({__esModule: true, default: () => mockEndMeeting}))

type EndIdleMeetings = ReturnType<typeof useEndIdleMeetings>
type PickedMeetings = Parameters<typeof useEndIdleMeetings>[0]

interface ProbeProps {
  pickedMeetings: PickedMeetings
  latestEnd: {current: EndIdleMeetings | null}
  renderedSteps: IdleEndStep[]
}

const EndIdleMeetingsProbe = (props: ProbeProps) => {
  const {pickedMeetings, latestEnd, renderedSteps} = props
  latestEnd.current = useEndIdleMeetings(pickedMeetings)
  renderedSteps.push(latestEnd.current.step)
  return null
}

const pickedMeeting = (id: string) => ({
  id,
  name: `Retro ${id}`,
  meetingType: 'retrospective' as const,
  team: {id: 'alpha', name: 'Alpha'}
})
const firstMeeting = pickedMeeting('first')
const secondMeeting = pickedMeeting('second')

const makePendingRead = () => {
  let answer = () => {}
  let fail = () => {}
  const promise = new Promise<void>((resolve, reject) => {
    answer = resolve
    fail = () => reject(new Error('offline'))
  })
  return {read: {toPromise: () => promise}, answer, fail}
}

let mountedRoot: Root | null = null

afterEach(() => {
  act(() => mountedRoot?.unmount())
  mountedRoot = null
  jest.useRealTimers()
  jest.resetAllMocks()
  mockAtmosphere.viewerId = 'viewerA'
  window.history.replaceState(null, '', '/')
})

const renderEndIdleMeetings = (initialPickedMeetings: PickedMeetings) => {
  const latestEnd: ProbeProps['latestEnd'] = {current: null}
  const renderedSteps: IdleEndStep[] = []
  const root = createRoot(document.createElement('div'))
  mountedRoot = root
  const render = (pickedMeetings: PickedMeetings) =>
    act(() =>
      root.render(
        <EndIdleMeetingsProbe
          pickedMeetings={pickedMeetings}
          latestEnd={latestEnd}
          renderedSteps={renderedSteps}
        />
      )
    )
  render(initialPickedMeetings)
  return {latestEnd, renderedSteps, rerender: render}
}

test('asks only while something is picked, and stays reviewing once the picks run out', async () => {
  mockFetchQuery.mockReturnValue({toPromise: () => Promise.resolve()})
  const {latestEnd, renderedSteps, rerender} = renderEndIdleMeetings([firstMeeting])
  await act(async () => latestEnd.current!.ask())
  expect(latestEnd.current!.step).toBe('asking')
  const stepCountWhileAsking = renderedSteps.length
  rerender([])
  rerender([firstMeeting])
  expect(renderedSteps.slice(stepCountWhileAsking)).not.toContain('asking')
  expect(latestEnd.current!.step).toBe('reviewing')
})

test('holds Yes for the latest re-read, even after Cancel and End again, and a failed read frees it', async () => {
  const firstRead = makePendingRead()
  const secondRead = makePendingRead()
  mockFetchQuery.mockReturnValueOnce(firstRead.read).mockReturnValueOnce(secondRead.read)
  const {latestEnd} = renderEndIdleMeetings([firstMeeting])
  act(() => latestEnd.current!.ask())
  act(() => latestEnd.current!.cancel())
  expect(latestEnd.current!.step).toBe('reviewing')
  act(() => latestEnd.current!.ask())
  expect(mockFetchQuery).toHaveBeenLastCalledWith(
    mockAtmosphere,
    idleMeetingsRouteQuery,
    {},
    {fetchPolicy: 'network-only'}
  )
  await act(async () => firstRead.answer())
  expect(latestEnd.current!.isRereading).toBe(true)
  act(() => latestEnd.current!.confirm())
  expect(getIdleEndRun()).toBeNull()
  await act(async () => secondRead.fail())
  expect(latestEnd.current).toMatchObject({step: 'asking', isRereading: false})
})

test('hands the run the picks as plain data, in the order given, and lands on Activities with the result', async () => {
  jest.useFakeTimers()
  window.history.replaceState(null, '', '/meetings/idle')
  mockEndMeeting.mockResolvedValue('ended')
  mockNavigate.mockResolvedValue(undefined)
  const {latestEnd} = renderEndIdleMeetings([secondMeeting, firstMeeting])
  act(() => latestEnd.current!.confirm())
  const meetingsToEnd = [idleRunMeeting('second'), idleRunMeeting('first')]
  expect(latestEnd.current).toMatchObject({step: 'ending', endingRun: {meetings: meetingsToEnd}})
  await act(() => jest.advanceTimersByTimeAsync(0))
  expect(mockEndMeeting.mock.calls).toEqual(meetingsToEnd.map((meeting) => [meeting]))
  expect(mockNavigate).toHaveBeenCalledWith({
    to: '/meetings',
    search: true,
    state: {idleEndResult: {endedMeetings: meetingsToEnd, failedMeetings: []}}
  })
  expect(mockAtmosphere.eventEmitter.emit).not.toHaveBeenCalled()
  expect(latestEnd.current).toMatchObject({step: 'reviewing', endingRun: null})
  expect(jest.getTimerCount()).toBe(0)
})

test('tells a person who left how it went, without moving them', async () => {
  window.history.replaceState(null, '', '/me/tasks')
  mockEndMeeting.mockResolvedValue('ended')
  const {latestEnd} = renderEndIdleMeetings([firstMeeting])
  act(() => latestEnd.current!.confirm())
  await act(flushPromises)
  expect(mockAtmosphere.eventEmitter.emit).toHaveBeenCalledWith('addSnackbar', {
    key: 'idleMeetingsEnded',
    message: 'Ended 1 idle meeting.',
    autoDismiss: 5
  })
  expect(mockNavigate).not.toHaveBeenCalled()
})

test.each(['/meetings/idle', '/me/tasks'])(
  'once the viewer changes, sends no more ends, and on %s neither lands nor tells',
  async (pathname) => {
    window.history.replaceState(null, '', pathname)
    const pendingEnd = makePendingEnd()
    mockEndMeeting.mockReturnValueOnce(pendingEnd.promise)
    const {latestEnd} = renderEndIdleMeetings([firstMeeting, secondMeeting])
    act(() => latestEnd.current!.confirm())
    mockAtmosphere.viewerId = 'viewerB'
    await act(async () => {
      pendingEnd.settle('ended')
      await flushPromises()
    })
    expect(mockEndMeeting).toHaveBeenCalledTimes(1)
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(mockAtmosphere.eventEmitter.emit).not.toHaveBeenCalled()
    expect(getIdleEndRun()).toBeNull()
  }
)

test('clears the run when landing on Activities never settles', async () => {
  jest.useFakeTimers()
  window.history.replaceState(null, '', '/meetings/idle')
  mockEndMeeting.mockResolvedValue('ended')
  mockNavigate.mockReturnValue(new Promise<void>(() => {}))
  const {latestEnd} = renderEndIdleMeetings([firstMeeting])
  act(() => latestEnd.current!.confirm())
  await act(() => jest.advanceTimersByTimeAsync(GO_TO_ACTIVITIES_TIMEOUT_MS - 1))
  expect(mockNavigate).toHaveBeenCalledTimes(1)
  expect(latestEnd.current!.step).toBe('ending')
  await act(() => jest.advanceTimersByTimeAsync(1))
  expect(latestEnd.current).toMatchObject({step: 'reviewing', endingRun: null})
})
