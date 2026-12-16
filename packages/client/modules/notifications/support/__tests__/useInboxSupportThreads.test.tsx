import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {useInboxSupportThreads_viewer$key} from '../../../../__generated__/useInboxSupportThreads_viewer.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import useInboxSupportThreads, {type InboxSupportThread} from '../useInboxSupportThreads'

let mockViewer: object

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockViewer
}))

let root: Root
let container: HTMLElement
let inboxSupportThreads: InboxSupportThread[]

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

const viewerRef = {} as useInboxSupportThreads_viewer$key

const InboxSupportThreadsProbe = () => {
  inboxSupportThreads = useInboxSupportThreads(viewerRef)
  return null
}

const readSupportThreads = async (supportThreads: object[]) => {
  mockViewer = {id: 'user1', supportThreads}
  await act(async () => root.render(<InboxSupportThreadsProbe />))
  return inboxSupportThreads
}

const trialThread = {
  id: 'supportThread:trial',
  status: 'open',
  subject: 'Trial extension',
  lastMessageAt: '2026-12-08T11:58:00',
  unreadCount: 2,
  organization: {id: 'o1', name: 'Acme'},
  lastMessage: {plaintextContent: 'Done. Your trial is extended to Dec 14.'},
  members: [
    {name: 'Jordan', isStaff: false},
    {name: 'Maya', isStaff: true}
  ]
}

test('a conversation with unread messages is UNREAD, dated by its last message, about its organization', async () => {
  expect(await readSupportThreads([trialThread])).toEqual([
    {
      id: 'supportThread:trial',
      status: 'UNREAD',
      isOpen: true,
      unreadCount: 2,
      createdAt: '2026-12-08T11:58:00',
      searchText:
        'Trial extension\nDone. Your trial is extended to Dec 14.\nMaya · Parabol Support\nAcme',
      scope: {kind: 'organization', option: {id: 'o1', name: 'Acme'}},
      burst: null,
      supportThreadRef: trialThread
    }
  ])
})

test('a resolved, seen conversation is READ and not open', async () => {
  const [resolvedThread] = await readSupportThreads([
    {...trialThread, status: 'resolved', unreadCount: 0, lastMessage: null}
  ])
  expect(resolvedThread).toMatchObject({status: 'READ', isOpen: false})
  expect(resolvedThread!.searchText).toBe('Trial extension\nMaya · Parabol Support\nAcme')
})

test('a conversation is found by the title its row shows', async () => {
  const [staffedThread] = await readSupportThreads([trialThread])
  expect(staffedThread!.searchText.split('\n')).toContain('Maya · Parabol Support')
  const [unstaffedThread] = await readSupportThreads([
    {...trialThread, members: [{name: 'Jordan', isStaff: false}]}
  ])
  expect(unstaffedThread!.searchText.split('\n')).toContain('Parabol Support')
})

test('every conversation is returned, newest message first', async () => {
  const supportThreads = await readSupportThreads([
    {...trialThread, id: 'supportThread:older', lastMessageAt: '2026-12-01T09:00:00'},
    {...trialThread, id: 'supportThread:resolved', status: 'resolved', unreadCount: 0},
    {...trialThread, id: 'supportThread:newest', lastMessageAt: '2026-12-09T09:00:00'}
  ])
  expect(supportThreads.map(({id}) => id)).toEqual([
    'supportThread:newest',
    'supportThread:resolved',
    'supportThread:older'
  ])
})
