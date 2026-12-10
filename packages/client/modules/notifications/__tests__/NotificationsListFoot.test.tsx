import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import NotificationsListFoot from '../NotificationsListFoot'

const acme: SupportStartOrg = {id: 'org-acme', name: 'Acme'}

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
  destroyTestRouters()
  container.remove()
  Reflect.deleteProperty(happyWindow, '__ACTION__')
})

const renderFoot = async (startOrgs: readonly SupportStartOrg[], isMailOn: boolean | null) => {
  if (isMailOn !== null) {
    Object.assign(happyWindow, {
      __ACTION__: {SUPPORT_EMAIL_ENABLED: isMailOn, SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'}
    })
  }
  const router = createTestRouter({
    routes: {'/notifications': <NotificationsListFoot startOrgs={startOrgs} />},
    initialEntry: '/notifications'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return router
}

const getEntries = () =>
  Array.from(container.querySelectorAll('a')).map(({textContent}) => textContent)

test.each([
  {startOrgs: [acme], isMailOn: true, entries: ['Message Parabol', 'Email us']},
  {startOrgs: [acme], isMailOn: false, entries: ['Message Parabol']},
  {startOrgs: [], isMailOn: true, entries: []},
  {startOrgs: [], isMailOn: false, entries: []}
])(
  'start orgs $startOrgs, mail $isMailOn shows $entries',
  async ({startOrgs, isMailOn, entries}) => {
    await renderFoot(startOrgs, isMailOn)
    expect(getEntries()).toEqual(entries)
    expect(container.childElementCount).toBe(entries.length === 0 ? 0 : 1)
  }
)

test('Message Parabol shows, and Email us does not, before the deployment’s settings are on the page', async () => {
  await renderFoot([acme], null)
  expect(getEntries()).toEqual(['Message Parabol'])
})

test('Message Parabol links to the new conversation in Inbox', async () => {
  await renderFoot([acme], true)
  const messageParabol = container.querySelector('a[href^="/notifications"]')!
  expect(messageParabol.textContent).toBe('Message Parabol')
  expect(messageParabol.getAttribute('href')).toBe('/notifications?supportThread=new')
})

test('Email us opens the person’s own mail client, addressed to the deployment’s address', async () => {
  await renderFoot([acme], true)
  const emailUs = container.querySelector('a[href^="mailto:"]')!
  expect(emailUs.getAttribute('href')).toBe('mailto:support@parabol.co')
  expect(emailUs.textContent).toBe('Email us')
})

test('Email us is named by the words people see, so saying them finds it', async () => {
  await renderFoot([acme], true)
  const emailUs = container.querySelector('a[href^="mailto:"]')!
  expect(emailUs.hasAttribute('aria-label')).toBe(false)
  expect(emailUs.hasAttribute('aria-labelledby')).toBe(false)
  expect(emailUs.textContent).toBe('Email us')
})

test('both are outline buttons with an icon, and Message Parabol takes the room Email us leaves', async () => {
  await renderFoot([acme], true)
  const buttons = Array.from(container.querySelectorAll('a'))
  expect(buttons).toHaveLength(2)
  for (const button of buttons) {
    expect(button.classList.contains('border-hairline-strong')).toBe(true)
    expect(button.querySelector('svg')).not.toBeNull()
  }
  const [messageParabol, emailUs] = buttons
  expect(messageParabol?.classList.contains('flex-1')).toBe(true)
  expect(emailUs?.classList.contains('flex-1')).toBe(false)
})

test('the foot sits under the list on a hairline, padded like the board’s list foot', async () => {
  await renderFoot([acme], true)
  const foot = container.firstElementChild!
  expect(foot.className).toContain('border-hairline')
  expect(foot.className).toContain('border-t')
  expect(foot.className).toContain('px-4')
  expect(foot.className).toContain('pt-3')
  expect(foot.className).toContain('pb-4')
  expect(foot.className).toContain('shrink-0')
})
