import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import InboxPinnedSection from '../InboxPinnedSection'
import type {InboxSupportThread} from '../useInboxSupportThreads'
import makeInboxSupportThread from './makeInboxSupportThread'

interface RowProps {
  thread: {id: string}
  isSelected: boolean
  now: number
  replace: boolean
}

jest.mock('../SupportThreadRow', () => ({
  __esModule: true,
  default: ({thread, isSelected, now, replace}: RowProps) => (
    <div
      data-row={thread.id}
      data-selected={String(isSelected)}
      data-now={String(now)}
      data-replace={String(replace)}
    />
  )
}))

const now = new Date('2026-12-08T12:00:00').getTime()

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderSection = async (pinned: readonly InboxSupportThread[], selectedId: string | null) => {
  await act(async () =>
    root.render(
      <InboxPinnedSection sections={{pinned}} selectedId={selectedId} now={now} replace={false} />
    )
  )
  return Array.from(container.querySelectorAll<HTMLElement>('[data-row]'))
}

test('draws Pinned as a list named by its heading, one row per conversation in order', async () => {
  const rows = await renderSection(
    [makeInboxSupportThread('supportThread:first'), makeInboxSupportThread('supportThread:second')],
    'supportThread:second'
  )
  const heading = container.querySelector('h2')!
  expect(heading.textContent).toBe('Pinned')
  const list = container.querySelector('ul')!
  expect(list.getAttribute('aria-labelledby')).toBe(heading.id)
  expect(Array.from(list.children).map((item) => item.tagName)).toEqual(['LI', 'LI'])
  expect(rows.map((row) => row.dataset.row)).toEqual([
    'supportThread:first',
    'supportThread:second'
  ])
  expect(rows.map((row) => row.dataset.selected)).toEqual(['false', 'true'])
  expect(rows.map((row) => row.dataset.now)).toEqual([String(now), String(now)])
  expect(rows.map((row) => row.dataset.replace)).toEqual(['false', 'false'])
})

test('draws nothing with no pinned conversation', async () => {
  await renderSection([], null)
  expect(container.innerHTML).toBe('')
})
