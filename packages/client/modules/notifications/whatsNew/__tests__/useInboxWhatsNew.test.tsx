import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useInboxWhatsNew_viewer$key} from '../../../../__generated__/useInboxWhatsNew_viewer.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import useInboxWhatsNew, {type InboxWhatsNewEntry} from '../useInboxWhatsNew'

let mockViewer: object

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockViewer
}))

let root: Root
let container: HTMLElement
let inboxWhatsNewEntries: InboxWhatsNewEntry[]

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.useFakeTimers({now: new Date('2026-12-09T12:00:00')})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  jest.useRealTimers()
})

const viewerRef = {} as useInboxWhatsNew_viewer$key

const InboxWhatsNewProbe = () => {
  inboxWhatsNewEntries = useInboxWhatsNew(viewerRef)
  return null
}

const readEntries = async (whatsNew: object[]) => {
  mockViewer = {whatsNew}
  await act(async () => root.render(<InboxWhatsNewProbe />))
  return inboxWhatsNewEntries
}

const embedBlocksEntry = {
  id: 'WhatsNew:fixtureEntry',
  title: 'Embed blocks in Pages',
  body: ['Paste a link to see it inline.', 'Figma, Loom and YouTube work today.'],
  createdAt: '2026-12-08T09:00:00',
  expiresAt: '2027-01-07T09:00:00',
  readAt: null
}

test('an unread entry is UNREAD and searchable by every paragraph', async () => {
  expect(await readEntries([embedBlocksEntry])).toEqual([
    {
      id: 'WhatsNew:fixtureEntry',
      status: 'UNREAD',
      createdAt: '2026-12-08T09:00:00',
      searchText:
        'Embed blocks in Pages\nPaste a link to see it inline.\nFigma, Loom and YouTube work today.',
      scope: null,
      burst: null,
      whatsNewEntryRef: embedBlocksEntry
    }
  ])
})

test('a read entry is listed until it expires', async () => {
  const [readEntry] = await readEntries([
    {...embedBlocksEntry, expiresAt: '2026-12-09T12:01:00', readAt: '2026-12-08T10:00:00'}
  ])
  expect(readEntry!.status).toBe('READ')
})

test('a read entry past its expiry is dropped', async () => {
  const shownEntries = await readEntries([
    {...embedBlocksEntry, expiresAt: '2026-12-09T11:59:00', readAt: '2026-12-08T10:00:00'}
  ])
  expect(shownEntries).toEqual([])
})

test('an unread entry past its expiry is dropped', async () => {
  const shownEntries = await readEntries([
    {...embedBlocksEntry, id: 'WhatsNew:expiredEntry', expiresAt: '2026-12-09T11:59:00'},
    embedBlocksEntry
  ])
  expect(shownEntries.map(({id}) => id)).toEqual(['WhatsNew:fixtureEntry'])
})
