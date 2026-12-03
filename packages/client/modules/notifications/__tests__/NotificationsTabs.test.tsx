import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationsTabs from '../NotificationsTabs'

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

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderTabs = async (unreadCount: number) => {
  await act(async () => root.render(<NotificationsTabs unreadCount={unreadCount} />))
  const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
  const getTabLabelled = (label: string) => {
    const tab = tabs.find(({textContent}) => textContent?.startsWith(label))
    if (!tab) throw new Error(`no ${label} tab`)
    return tab
  }
  return {
    tablist: container.querySelector('[role="tablist"]'),
    inboxTab: getTabLabelled('Inbox'),
    historyTab: getTabLabelled('History')
  }
}

test('the tabs are a tablist named Notifications', async () => {
  const {tablist} = await renderTabs(6)
  expect(tablist?.getAttribute('aria-label')).toBe('Notifications')
})

test('Inbox is selected, carries the unread count, and is the only tab in the tab order', async () => {
  const {inboxTab} = await renderTabs(6)
  expect(inboxTab.textContent).toBe('Inbox · 6')
  expect(inboxTab.getAttribute('aria-selected')).toBe('true')
  expect(inboxTab.tabIndex).toBe(0)
})

test('with nothing unread the label is just Inbox', async () => {
  const {inboxTab} = await renderTabs(0)
  expect(inboxTab.textContent).toBe('Inbox')
})

test('History is disabled and not selected', async () => {
  const {historyTab} = await renderTabs(6)
  expect(historyTab.textContent).toBe('History')
  expect(historyTab.disabled).toBe(true)
  expect(historyTab.getAttribute('aria-selected')).toBe('false')
})
