import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import useIdlePicks from '../useIdlePicks'

type IdlePicks = ReturnType<typeof useIdlePicks>

interface ProbeProps {
  idleMeetingIds: readonly string[]
  defaultPickIds: ReadonlySet<string>
  retryMeetingIds?: readonly string[]
  latestPicks: {current: IdlePicks | null}
}

const IdlePicksProbe = (props: ProbeProps) => {
  const {idleMeetingIds, defaultPickIds, retryMeetingIds, latestPicks} = props
  latestPicks.current = useIdlePicks(idleMeetingIds, defaultPickIds, retryMeetingIds)
  return null
}

const idleMeetingIds = ['a', 'b', 'c']
const defaultPickIds = new Set(['a'])

let mountedRoot: Root | null = null

afterEach(() => {
  act(() => mountedRoot?.unmount())
  mountedRoot = null
})

const renderIdlePicks = (
  initialIdleMeetingIds: readonly string[],
  initialDefaultPickIds: ReadonlySet<string>,
  retryMeetingIds?: readonly string[]
) => {
  const latestPicks: ProbeProps['latestPicks'] = {current: null}
  const root = createRoot(document.createElement('div'))
  mountedRoot = root
  const render = (nextIdleMeetingIds: readonly string[]) =>
    act(() =>
      root.render(
        <IdlePicksProbe
          idleMeetingIds={nextIdleMeetingIds}
          defaultPickIds={initialDefaultPickIds}
          retryMeetingIds={retryMeetingIds}
          latestPicks={latestPicks}
        />
      )
    )
  render(initialIdleMeetingIds)
  return {latestPicks, rerender: render}
}

test('starts from the default picks', () => {
  const {latestPicks} = renderIdlePicks(idleMeetingIds, defaultPickIds)
  expect([...latestPicks.current!.pickedIds]).toEqual(['a'])
  expect(latestPicks.current).toMatchObject({isDefault: true, isRetryPicks: false})
})

test('starts from the meetings that could not be ended, kept to those still idle', () => {
  const {latestPicks} = renderIdlePicks(idleMeetingIds, defaultPickIds, ['b', 'endedElsewhere'])
  expect([...latestPicks.current!.pickedIds]).toEqual(['b'])
  expect(latestPicks.current).toMatchObject({isDefault: false, isRetryPicks: true})
})

test('starts from the default picks when none of the retry meetings is still idle', () => {
  const {latestPicks} = renderIdlePicks(idleMeetingIds, defaultPickIds, ['endedElsewhere'])
  expect([...latestPicks.current!.pickedIds]).toEqual(['a'])
  expect(latestPicks.current).toMatchObject({isDefault: true, isRetryPicks: false})
})

test('stops calling them retry picks once none is still idle', () => {
  const {latestPicks, rerender} = renderIdlePicks(idleMeetingIds, defaultPickIds, ['b'])
  rerender(['a', 'c'])
  expect(latestPicks.current).toMatchObject({isRetryPicks: false})
})

test('two pick changes in one tick both land', () => {
  const {latestPicks} = renderIdlePicks(idleMeetingIds, defaultPickIds)
  act(() => {
    latestPicks.current!.setPicked(['a'], false)
    latestPicks.current!.setPicked(['b'], true)
  })
  expect([...latestPicks.current!.pickedIds]).toEqual(['b'])
})

test('a pick change ends the retry picks, and reset returns to the default', () => {
  const {latestPicks} = renderIdlePicks(idleMeetingIds, defaultPickIds, ['b'])
  act(() => latestPicks.current!.setPicked(['c'], true))
  expect(latestPicks.current).toMatchObject({isDefault: false, isRetryPicks: false})
  act(() => latestPicks.current!.resetPicks())
  expect([...latestPicks.current!.pickedIds]).toEqual(['a'])
  expect(latestPicks.current).toMatchObject({isDefault: true, isRetryPicks: false})
})
