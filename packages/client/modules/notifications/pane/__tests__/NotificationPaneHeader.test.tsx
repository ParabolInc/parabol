import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {HOUR} from '../../../../utils/date/relativeDate'
import type {NotificationContent} from '../../content/NotificationContent'
import NotificationPaneHeader from '../NotificationPaneHeader'

const mockBreakpoint = {isWide: true}

jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))

const mentionContent: NotificationContent = {
  avatar: {kind: 'person', picture: null},
  message: (
    <>
      <b>Maya</b> mentioned you in a discussion in <b>Retro</b>
    </>
  ),
  place: 'C Team',
  action: null
}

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

const renderHeader = (isWide: boolean) => {
  mockBreakpoint.isWide = isWide
  const now = Date.now()
  const createdAt = new Date(now - 2 * HOUR).toISOString()
  act(() =>
    root.render(<NotificationPaneHeader content={mentionContent} createdAt={createdAt} now={now} />)
  )
  return container.querySelector('h2')!
}

test('below 1024 px the heading takes focus when the pane opens', () => {
  const heading = renderHeader(false)
  expect(heading.tabIndex).toBe(-1)
  expect(document.activeElement).toBe(heading)
})

test('at 1024 px and wider the heading leaves focus where it is', () => {
  const heading = renderHeader(true)
  expect(heading.tabIndex).toBe(-1)
  expect(document.activeElement).toBe(document.body)
})

test('wraps a long unbroken email in the heading and the meta', () => {
  const longEmail = 'n12-longemailrequesterwithanunbrokenaddressthatkeepsonrunning@example.org'
  const joinRequestContent: NotificationContent = {
    avatar: {kind: 'person', picture: null},
    message: (
      <>
        <b>{longEmail}</b> wants to join your organization
      </>
    ),
    place: longEmail,
    action: null
  }
  const now = Date.now()
  act(() =>
    root.render(
      <NotificationPaneHeader
        content={joinRequestContent}
        createdAt={new Date(now - 4 * HOUR).toISOString()}
        now={now}
      />
    )
  )
  const heading = container.querySelector('h2')!
  const meta = container.querySelector('p')!
  expect(heading.textContent).toBe(`${longEmail} wants to join your organization`)
  expect(meta.textContent).toBe(`${longEmail} · 4 hours ago`)
  expect(heading.className.split(' ')).toContain('wrap-break-word')
  expect(meta.className.split(' ')).toContain('wrap-break-word')
  expect(heading.parentElement!.className.split(' ')).toContain('min-w-0')
})
