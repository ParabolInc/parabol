import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {DemoPhase} from '../demoPhases'
import useDemoPlayback from '../useDemoPlayback'

let isReducedMotion = false
jest.mock('motion/react', () => ({useReducedMotion: () => isReducedMotion}))

type Playback = ReturnType<typeof useDemoPlayback>

const phase = (key: DemoPhase['key'], stepDurations: number[]): DemoPhase => ({
  key,
  label: key,
  description: '',
  stepDurations
})
const reflect = phase('reflect', [100, 100])
const group = phase('group', [100, 100, 100])
const checkin = phase('checkin', [100])

type PlaybackOptions = Parameters<typeof useDemoPlayback>[1]

interface ProbeProps {
  phases: DemoPhase[]
  options: PlaybackOptions
  latest: {current: Playback | null}
}

const PlaybackProbe = ({phases, options, latest}: ProbeProps) => {
  latest.current = useDemoPlayback(phases, options)
  return null
}

let mountedRoot: Root | null = null
const latest: {current: Playback | null} = {current: null}
const render = (phases: DemoPhase[], options: Partial<PlaybackOptions> = {}) => {
  act(() => {
    if (!mountedRoot) mountedRoot = createRoot(document.createElement('div'))
    mountedRoot.render(
      <PlaybackProbe phases={phases} options={{restartKey: 'retro', ...options}} latest={latest} />
    )
  })
}
// each step's timer starts after the render it causes, so time moves one step at a time
const advance = (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 100) act(() => jest.advanceTimersByTime(100))
}
const positionOf = () => [
  latest.current?.phaseIndex,
  latest.current?.step,
  latest.current?.isPlaying
]

beforeEach(() => {
  jest.useFakeTimers()
  isReducedMotion = false
})
afterEach(() => {
  act(() => mountedRoot?.unmount())
  mountedRoot = null
  jest.useRealTimers()
})

test('plays every step of every phase, then stops at the end', () => {
  render([reflect, group])
  expect(positionOf()).toEqual([0, 0, true])
  advance(100)
  expect(positionOf()).toEqual([0, 1, true])
  advance(100)
  expect(positionOf()).toEqual([1, 0, true])
  advance(300)
  expect(positionOf()).toEqual([1, 2, false])
  advance(1000)
  expect(positionOf()).toEqual([1, 2, false])
})

test('pausing holds the step, and playing at the end starts over', () => {
  render([reflect, group])
  act(() => latest.current?.togglePlaying())
  advance(1000)
  expect(positionOf()).toEqual([0, 0, false])
  act(() => latest.current?.selectPhase(1))
  advance(300)
  expect(positionOf()).toEqual([1, 2, false])
  act(() => latest.current?.togglePlaying())
  expect(positionOf()).toEqual([0, 0, true])
})

test('clicking a phase plays from its start', () => {
  render([reflect, group])
  act(() => latest.current?.selectPhase(1))
  expect(positionOf()).toEqual([1, 0, true])
})

test('a phase toggled in before the playing one leaves that one playing', () => {
  render([reflect, group])
  advance(200)
  expect(positionOf()).toEqual([1, 0, true])
  render([checkin, reflect, group])
  expect(positionOf()).toEqual([2, 0, true])
})

test('another meeting type plays from the start', () => {
  render([reflect, group], {showKey: 'startStop', showPhaseKey: 'reflect'})
  advance(200)
  render([reflect, group], {restartKey: 'poker', showKey: 'fibonacci'})
  expect(positionOf()).toEqual([0, 0, true])
})

test('another template pauses at the start of the phase that shows it', () => {
  render([checkin, reflect, group], {showKey: 'startStop', showPhaseKey: 'reflect'})
  advance(300)
  expect(positionOf()).toEqual([2, 0, true])
  render([checkin, reflect, group], {showKey: 'gladSad', showPhaseKey: 'reflect'})
  expect(positionOf()).toEqual([1, 0, false])
  advance(1000)
  expect(positionOf()).toEqual([1, 0, false])
  act(() => latest.current?.togglePlaying())
  advance(100)
  expect(positionOf()).toEqual([1, 1, true])
})

test('another template with no phase to show plays from the start', () => {
  render([reflect, group], {showKey: 'fibonacci'})
  advance(200)
  render([reflect, group], {showKey: 'tShirt'})
  expect(positionOf()).toEqual([0, 0, true])
})

test('under reduced motion nothing plays and each phase shows its finished step', () => {
  isReducedMotion = true
  render([reflect, group])
  expect(positionOf()).toEqual([0, 1, false])
  advance(1000)
  expect(positionOf()).toEqual([0, 1, false])
  act(() => latest.current?.selectPhase(1))
  expect(positionOf()).toEqual([1, 2, false])
  act(() => latest.current?.togglePlaying())
  expect(positionOf()).toEqual([1, 2, false])
})

test('covering the demo holds its step, and uncovering it plays on', () => {
  render([reflect, group])
  advance(100)
  render([reflect, group], {isCovered: true})
  advance(1000)
  expect(positionOf()).toEqual([0, 1, true])
  render([reflect, group], {isCovered: false})
  advance(100)
  expect(positionOf()).toEqual([1, 0, true])
})
