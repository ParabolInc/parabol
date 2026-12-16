import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {ReplyAvailability} from '../getReplyAvailability'
import NotificationReplyClosedNote from '../NotificationReplyClosedNote'

jest.mock('../../../../ui/icons/Info', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('svg', {'data-icon': 'Info'})
}))

const joinFirstNote = 'Reply once you’ve joined Sprint 42 Retro.'
const repliesClosedNote = 'Sprint 42 Retro has ended, so replies are closed.'

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try {
    act(() => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const renderNote = (availability: ReplyAvailability, meetingName = 'Sprint 42 Retro') => {
  act(() =>
    root.render(
      <NotificationReplyClosedNote availability={availability} meetingName={meetingName} />
    )
  )
  return container.querySelector('p')
}

test.each([
  {testName: 'asks a newcomer to join first', availability: 'notInMeeting', text: joinFirstNote},
  {
    testName: "says an ended meeting's replies are closed",
    availability: 'meetingEnded',
    text: repliesClosedNote
  }
] as const)('$testName', ({availability, text}) => {
  const note = renderNote(availability)!
  expect(note.textContent).toBe(text)
  expect(note.querySelector('svg')!.getAttribute('data-icon')).toBe('Info')
  expect(note.className.split(' ')).toContain('mt-4')
})

test.each(['open', 'gone'] as const)(
  'draws nothing when replies are open or the comment is gone (%s)',
  (availability) => {
    renderNote(availability)
    expect(container.childNodes).toHaveLength(0)
  }
)

test('wraps a long meeting name', () => {
  const longMeetingName = 'Retro'.repeat(30)
  const noteText = renderNote('meetingEnded', longMeetingName)!.querySelector('span')!
  expect(noteText.textContent).toBe(`${longMeetingName} has ended, so replies are closed.`)
  expect(noteText.className.split(' ')).toContain('wrap-break-word')
})
