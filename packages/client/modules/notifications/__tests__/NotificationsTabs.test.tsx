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

const collectText = (node: Node, isLeftOut: (element: Element) => boolean): string =>
  Array.from(node.childNodes)
    .map((child) => {
      if (!(child instanceof Element)) return child.textContent ?? ''
      return isLeftOut(child) ? '' : collectText(child, isLeftOut)
    })
    .join('')

const getVisibleText = (tab: HTMLElement) =>
  collectText(tab, (element) => element.classList.contains('sr-only'))

const getAccessibleName = (tab: HTMLElement) =>
  collectText(tab, (element) => element.getAttribute('aria-hidden') === 'true').trim()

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

test('Inbox is selected and is the only tab in the tab order', async () => {
  const {inboxTab} = await renderTabs(6)
  expect(inboxTab.getAttribute('aria-selected')).toBe('true')
  expect(inboxTab.tabIndex).toBe(0)
})

test('Inbox shows the unread count, and screen readers hear it as unread', async () => {
  const {inboxTab} = await renderTabs(6)
  expect(getVisibleText(inboxTab)).toBe('Inbox · 6')
  expect(getAccessibleName(inboxTab)).toBe('Inbox 6 unread')
})

test('Inbox shows 99+ above 99, and screen readers hear the full count', async () => {
  const {inboxTab} = await renderTabs(522)
  expect(getVisibleText(inboxTab)).toBe('Inbox · 99+')
  expect(getAccessibleName(inboxTab)).toBe('Inbox 522 unread')
})

test('with nothing unread the label is just Inbox', async () => {
  const {inboxTab} = await renderTabs(0)
  expect(getVisibleText(inboxTab)).toBe('Inbox')
  expect(getAccessibleName(inboxTab)).toBe('Inbox')
  expect(inboxTab.querySelector('.sr-only')).toBeNull()
})

test('History is disabled and not selected', async () => {
  const {historyTab} = await renderTabs(6)
  expect(historyTab.textContent).toBe('History')
  expect(historyTab.disabled).toBe(true)
  expect(historyTab.getAttribute('aria-selected')).toBe('false')
})

test('both tabs show a focus outline inside the tab, so the page edge does not clip it', async () => {
  const {inboxTab, historyTab} = await renderTabs(6)
  for (const tab of [inboxTab, historyTab]) {
    expect(tab.className).toContain('focus-visible:outline-accent-strong')
    expect(tab.className).toContain('focus-visible:-outline-offset-2')
    expect(tab.className).not.toContain('focus-visible:outline-offset-2')
  }
})
