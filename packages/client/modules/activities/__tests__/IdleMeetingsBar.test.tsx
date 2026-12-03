import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import getIdleBarCopy from '../getIdleBarCopy'
import getIdleConfirmCopy from '../getIdleConfirmCopy'
import IdleMeetingsBar from '../IdleMeetingsBar'
import useEndIdleMeetings from '../useEndIdleMeetings'
import {retroPhases} from './idleMeetingFixtures'

jest.mock('~/hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'viewerA'})
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => jest.fn()
}))
jest.mock('relay-runtime', () => ({
  ...jest.requireActual('relay-runtime'),
  fetchQuery: () => ({toPromise: () => Promise.resolve()})
}))
jest.mock('../useEndMeetings', () => ({__esModule: true, default: () => jest.fn()}))

const pickedRetro = {
  id: 'retro1',
  name: 'Retro 1',
  meetingType: 'retrospective' as const,
  facilitatorStageId: 'topic1',
  phases: retroPhases(false),
  team: {id: 'alpha', name: 'Alpha'}
}
type PickedRetro = typeof pickedRetro

const IdleMeetingsBarProbe = (props: {pickedMeetings: PickedRetro[]}) => {
  const {pickedMeetings} = props
  const {step, isRereading, ask, cancel, confirm} = useEndIdleMeetings(pickedMeetings)
  const pickedCount = pickedMeetings.length
  return (
    <IdleMeetingsBar
      step={step}
      copy={getIdleBarCopy({
        pickedCount,
        totalCount: 2,
        defaultPickCount: 1,
        isDefault: true,
        isRetryPicks: false,
        needsLookMeetingTypes: []
      })}
      confirmCopy={getIdleConfirmCopy(pickedMeetings)}
      endingLabel=''
      pickedCount={pickedCount}
      totalCount={2}
      isDefault
      isRereading={isRereading}
      onSetAllPicked={() => {}}
      onReset={() => {}}
      onAsk={ask}
      onCancel={cancel}
      onConfirm={confirm}
    />
  )
}

let mountedRoot: Root | null = null
let mountedContainer: HTMLElement | null = null

afterEach(() => {
  act(() => mountedRoot?.unmount())
  mountedContainer?.remove()
  mountedRoot = null
  mountedContainer = null
})

test('goes back to reviewing when live removals take every pick while it asks, focusing select-all', async () => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mountedRoot = root
  mountedContainer = container
  const render = (pickedMeetings: PickedRetro[]) =>
    act(() => root.render(<IdleMeetingsBarProbe pickedMeetings={pickedMeetings} />))
  render([pickedRetro])
  const endButton = [...container.querySelectorAll('button')].find(
    ({textContent}) => textContent === 'End 1 meeting'
  )!
  await act(async () => endButton.click())
  expect(container.textContent).toContain('Yes, end 1 meeting')
  expect(document.activeElement?.textContent).toBe('Cancel')
  render([])
  expect(container.querySelector('[role="group"]')).toBeNull()
  expect(container.textContent).not.toContain('0 meetings')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Select all 2')
})
