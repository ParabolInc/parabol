import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import getMeetingsNavLabel from '../../../activities/getMeetingsNavLabel'
import type {TeamInvitationState} from '../../getTeamInvitationState'
import TeamInvitationNote from '../TeamInvitationNote'

jest.mock('../../../../ui/icons/Group', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('svg', {'data-icon': 'Group'})
}))
jest.mock('../../../../ui/icons/Info', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('svg', {'data-icon': 'Info'})
}))

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderNote = (state: TeamInvitationState, navLabel = getMeetingsNavLabel(true)) => {
  act(() =>
    root.render(
      <TeamInvitationNote
        state={state}
        teamName='Platform'
        inviterName='Ana Lopez'
        inviterEmail='ana@acme.co'
        navLabel={navLabel}
      />
    )
  )
  return container.querySelector('p')!
}

test.each([
  {
    state: 'open',
    icon: 'Group',
    text: 'Once you join, Platform’s activities show up in Activities, and you can see its tasks and the Pages shared with it.'
  },
  {
    state: 'joined',
    icon: 'Group',
    text: 'Platform’s activities now show up in Activities, and you can see its tasks and the Pages shared with it.'
  },
  {
    state: 'expired',
    icon: 'Info',
    text: 'The invitation to Platform has expired. Reach out to Ana Lopez at ana@acme.co to request a new one.'
  },
  {
    state: 'used',
    icon: 'Info',
    text: 'The invitation to Platform has already been redeemed.'
  }
] as const)('writes the note for an invitation that is $state', ({state, icon, text}) => {
  const note = renderNote(state)
  expect(note.textContent).toBe(text)
  expect(note.querySelector('svg')!.getAttribute('data-icon')).toBe(icon)
  expect(note.className.split(' ')).toContain('mt-6')
})

test('names Meetings when Activities is off', () => {
  expect(renderNote('open', getMeetingsNavLabel(false)).textContent).toBe(
    'Once you join, Platform’s activities show up in Meetings, and you can see its tasks and the Pages shared with it.'
  )
  expect(renderNote('joined', getMeetingsNavLabel(false)).textContent).toBe(
    'Platform’s activities now show up in Meetings, and you can see its tasks and the Pages shared with it.'
  )
})

test("links the inviter's email", () => {
  const note = renderNote('expired')
  const emailLink = note.querySelector('a')!
  expect(emailLink.getAttribute('href')).toBe('mailto:ana@acme.co')
  expect(emailLink.textContent).toBe('ana@acme.co')
  expect(emailLink.className.split(' ')).toEqual(
    expect.arrayContaining(['inline', 'wrap-anywhere', 'text-accent-strong', 'font-semibold'])
  )
  expect(emailLink.className.split(' ')).not.toContain('inline-flex')
})

test.each(['open', 'joined', 'used'] as const)(
  'links nothing when the invitation is %s',
  (state) => {
    expect(renderNote(state).querySelector('a')).toBeNull()
  }
)
