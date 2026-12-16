import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import useHeldUnreadIds from '../useHeldUnreadIds'
import type {InboxNotification} from '../useInboxNotifications'
import makeInboxWhatsNewEntry from '../whatsNew/__tests__/makeInboxWhatsNewEntry'
import type {InboxWhatsNewEntry} from '../whatsNew/useInboxWhatsNew'
import makeInboxNotification from './makeInboxNotification'

let root: Root
let container: HTMLElement
let heldUnreadState: ReturnType<typeof useHeldUnreadIds>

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

const HeldUnreadProbe = ({
  notifications,
  selectedId
}: {
  notifications: readonly InboxNotification[]
  selectedId: string | null
}) => {
  heldUnreadState = useHeldUnreadIds(notifications, selectedId)
  return null
}

const showRows = (notifications: readonly InboxNotification[], selectedId: string | null) =>
  root.render(<HeldUnreadProbe notifications={notifications} selectedId={selectedId} />)

const renderRows = async (
  notifications: readonly InboxNotification[],
  selectedId: string | null = null
) => {
  await act(async () => showRows(notifications, selectedId))
}

const release = async (notificationIds: readonly string[]) => {
  await act(async () => heldUnreadState.releaseHeldUnreadIds(notificationIds))
}

const isHeld = (id: string) => heldUnreadState.heldUnreadIds.has(id)

const renderBothOpenedThenSecondRead = async () => {
  const bothUnread = [makeInboxNotification('n1', 'UNREAD'), makeInboxNotification('n2', 'UNREAD')]
  await renderRows(bothUnread, 'n1')
  await renderRows(bothUnread, 'n2')
  await renderRows(
    [makeInboxNotification('n1', 'UNREAD'), makeInboxNotification('n2', 'READ')],
    'n2'
  )
  expect(isHeld('n2')).toBe(true)
}

test('holds a notification that was unread when the page opened it', async () => {
  await renderRows([makeInboxNotification('n1', 'UNREAD')], 'n1')
  await renderRows([makeInboxNotification('n1', 'READ')], 'n1')
  expect(isHeld('n1')).toBe(true)
})

test('an opened notification keeps its place after the page moves on and it is read', async () => {
  const bothUnread = [makeInboxNotification('n1', 'UNREAD'), makeInboxNotification('n2', 'UNREAD')]
  await renderRows(bothUnread, 'n1')
  await renderRows(bothUnread, 'n2')
  await renderRows(
    [makeInboxNotification('n1', 'READ'), makeInboxNotification('n2', 'UNREAD')],
    'n2'
  )
  expect(isHeld('n1')).toBe(true)
})

const makeBurstRow = (
  notificationIds: readonly string[],
  status: 'UNREAD' | 'READ',
  unreadIds: readonly string[]
) =>
  makeInboxNotification(notificationIds[0]!, status, {
    burst: {notificationIds, unreadIds, teamNames: notificationIds.map((id) => `Team ${id}`)}
  })

test('holds every notification in a burst that was unread when the page opened it', async () => {
  await renderRows([makeBurstRow(['k1', 'k2', 'k3'], 'UNREAD', ['k2'])], 'k1')
  expect(['k1', 'k2', 'k3'].map(isHeld)).toEqual([true, true, true])
})

test('holds a removal that joins the open burst while it is unread', async () => {
  await renderRows([makeBurstRow(['k1', 'k2'], 'UNREAD', ['k1', 'k2'])], 'k1')
  await renderRows([makeBurstRow(['k0', 'k1', 'k2'], 'UNREAD', ['k0'])], 'k0')
  expect(['k0', 'k1', 'k2'].map(isHeld)).toEqual([true, true, true])
})

test('does not hold a burst that was already read when the page opened it', async () => {
  await renderRows([makeBurstRow(['k1', 'k2'], 'READ', [])], 'k1')
  expect(['k1', 'k2'].map(isHeld)).toEqual([false, false])
})

test('does not hold one that was already read when the page opened it', async () => {
  await renderRows([makeInboxNotification('n1', 'READ')], 'n1')
  expect(isHeld('n1')).toBe(false)
})

test('does not hold a notification read somewhere else', async () => {
  await renderRows(
    [makeInboxNotification('n1', 'UNREAD'), makeInboxNotification('n2', 'UNREAD')],
    'n1'
  )
  await renderRows(
    [makeInboxNotification('n1', 'UNREAD'), makeInboxNotification('n2', 'READ')],
    'n1'
  )
  expect(isHeld('n2')).toBe(false)
  expect(isHeld('n1')).toBe(true)
})

test('does not hold a notification read while nothing is open', async () => {
  await renderRows([makeInboxNotification('n1', 'UNREAD')])
  await renderRows([makeInboxNotification('n1', 'READ')])
  expect(isHeld('n1')).toBe(false)
})

test('released rows leave Unread once they are read, released before', async () => {
  await renderBothOpenedThenSecondRead()
  await release(['n1'])
  await renderRows([makeInboxNotification('n1', 'READ'), makeInboxNotification('n2', 'READ')], 'n2')
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('released rows leave Unread once they are read, released in the same update', async () => {
  await renderBothOpenedThenSecondRead()
  await act(async () => {
    heldUnreadState.releaseHeldUnreadIds(['n1'])
    showRows([makeInboxNotification('n1', 'READ'), makeInboxNotification('n2', 'READ')], 'n2')
  })
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('released rows leave Unread once they are read, released after', async () => {
  await renderBothOpenedThenSecondRead()
  await renderRows([makeInboxNotification('n1', 'READ'), makeInboxNotification('n2', 'READ')], 'n2')
  expect(isHeld('n1')).toBe(true)
  await release(['n1'])
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

test('a released row is not held again if it is open and renders unread for a moment', async () => {
  await renderRows([makeInboxNotification('n1', 'UNREAD')], 'n1')
  await release(['n1'])
  await renderRows(
    [makeInboxNotification('n0', 'UNREAD'), makeInboxNotification('n1', 'UNREAD')],
    'n1'
  )
  await renderRows(
    [makeInboxNotification('n0', 'UNREAD'), makeInboxNotification('n1', 'UNREAD')],
    'n0'
  )
  await renderRows(
    [makeInboxNotification('n0', 'UNREAD'), makeInboxNotification('n1', 'READ')],
    'n0'
  )
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n0')).toBe(true)
})

test('a row read after a release keeps its place', async () => {
  const bothUnread = [makeInboxNotification('n1', 'UNREAD'), makeInboxNotification('n2', 'UNREAD')]
  await renderRows(bothUnread, 'n1')
  await renderRows(
    [makeInboxNotification('n1', 'READ'), makeInboxNotification('n2', 'UNREAD')],
    'n2'
  )
  await release(['n1'])
  await renderRows([makeInboxNotification('n1', 'READ'), makeInboxNotification('n2', 'READ')], 'n2')
  expect(isHeld('n1')).toBe(false)
  expect(isHeld('n2')).toBe(true)
})

const EntryHeldUnreadProbe = ({
  entries,
  selectedId
}: {
  entries: readonly InboxWhatsNewEntry[]
  selectedId: string | null
}) => {
  heldUnreadState = useHeldUnreadIds(entries, selectedId)
  return null
}

test('an entry opened while unread is held after it is read', async () => {
  const entryId = 'WhatsNew:fixtureEntry'
  const renderEntries = (entries: readonly InboxWhatsNewEntry[]) =>
    act(async () => root.render(<EntryHeldUnreadProbe entries={entries} selectedId={entryId} />))
  await renderEntries([makeInboxWhatsNewEntry(entryId, 'UNREAD')])
  await renderEntries([makeInboxWhatsNewEntry(entryId, 'READ')])
  expect(isHeld(entryId)).toBe(true)
})
