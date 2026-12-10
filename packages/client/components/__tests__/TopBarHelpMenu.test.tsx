import '../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../routing/__tests__/testRouter'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {Menu} from '../../ui/Menu/Menu'
import sleep from '../../utils/sleep'
import TopBarHelpMenu from '../TopBarHelpMenu'

interface SupportAction {
  SUPPORT_CHAT_ENABLED: boolean
  SUPPORT_EMAIL_ENABLED: boolean
  SUPPORT_EMAIL_ADDRESS: string
}

jest.mock('../../hooks/useBreakpoint', () => ({__esModule: true, default: () => true}))

let container: HTMLDivElement
let root: Root

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const openMenu = async (action: SupportAction, isMessageParabolShown = false) => {
  Object.assign(happyWindow, {__ACTION__: action})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  const router = createTestRouter({
    routes: {
      '/meetings': (
        <Menu trigger={<button type='button'>Help</button>}>
          <TopBarHelpMenu
            toggleShortcuts={() => {}}
            isMessageParabolShown={isMessageParabolShown}
          />
        </Menu>
      ),
      '/notifications': <div>Inbox</div>
    },
    initialEntry: '/meetings'
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const trigger = container.querySelector('button')!
  await act(async () => {
    trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
    await sleep(10)
  })
  return {menu: document.body.querySelector<HTMLElement>('[role="menu"]')!, router}
}

const labels = (menu: HTMLElement) =>
  Array.from(menu.querySelectorAll('[role="menuitem"]')).map((item) => item.textContent)

test.each([
  {chat: true, isMessageParabolShown: true, mail: true},
  {chat: true, isMessageParabolShown: true, mail: false},
  {chat: true, isMessageParabolShown: false, mail: true},
  {chat: true, isMessageParabolShown: false, mail: false},
  {chat: false, isMessageParabolShown: false, mail: true},
  {chat: false, isMessageParabolShown: false, mail: false}
])(
  'chat $chat, Message Parabol $isMessageParabolShown, mail $mail',
  async ({chat, isMessageParabolShown, mail}) => {
    const {menu} = await openMenu(
      {
        SUPPORT_CHAT_ENABLED: chat,
        SUPPORT_EMAIL_ENABLED: mail,
        SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'
      },
      isMessageParabolShown
    )
    const rowLabels = labels(menu)
    expect(rowLabels).not.toContain('Get help')
    if (isMessageParabolShown) {
      expect(rowLabels).toContain('Message Parabol')
    } else {
      expect(rowLabels).not.toContain('Message Parabol')
    }
    if (mail) {
      expect(menu.querySelectorAll('a[href="mailto:support@parabol.co"]')).toHaveLength(1)
      expect(rowLabels).toContain('Email Parabol Support')
      const contactLinks = Array.from(menu.querySelectorAll('a')).filter((anchor) =>
        anchor.getAttribute('href')?.includes('parabol.co/contact')
      )
      expect(contactLinks).toHaveLength(0)
    } else {
      expect(menu.querySelector('a[href^="mailto:"]')).toBeNull()
      expect(rowLabels).not.toContain('Email Parabol Support')
      expect(rowLabels).toContain('Documentation')
    }
  }
)

test('SUPPORT_EMAIL_ADDRESS sets the mailto target', async () => {
  const {menu} = await openMenu({
    SUPPORT_CHAT_ENABLED: false,
    SUPPORT_EMAIL_ENABLED: true,
    SUPPORT_EMAIL_ADDRESS: 'admins@acme.test'
  })
  const anchor = menu.querySelector('a[href^="mailto:"]')!
  expect(anchor.getAttribute('href')).toBe('mailto:admins@acme.test')
})

test('Message Parabol sits between Keyboard Shortcuts and Email Parabol Support', async () => {
  const {menu} = await openMenu(
    {
      SUPPORT_CHAT_ENABLED: true,
      SUPPORT_EMAIL_ENABLED: true,
      SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'
    },
    true
  )
  const rowLabels = labels(menu)
  expect(rowLabels.slice(0, 4)).toEqual([
    'Documentation',
    'Keyboard Shortcuts',
    'Message Parabol',
    'Email Parabol Support'
  ])
  expect(rowLabels[4]).toMatch(/^Version /)
})

test('Message Parabol is a link to the new conversation, with a Comment icon', async () => {
  const {menu} = await openMenu(
    {
      SUPPORT_CHAT_ENABLED: true,
      SUPPORT_EMAIL_ENABLED: false,
      SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'
    },
    true
  )
  const messageParabol = Array.from(menu.querySelectorAll('[role="menuitem"]')).find(
    ({textContent}) => textContent === 'Message Parabol'
  )!
  expect(messageParabol.tagName).toBe('A')
  expect(messageParabol.getAttribute('href')).toBe('/notifications?supportThread=new')
  expect(messageParabol.querySelector('svg')!.innerHTML).toContain('M21.99 4c0-1.1-.89-2-1.99-2')
})

test('choosing Message Parabol opens the new conversation in Inbox', async () => {
  const {menu, router} = await openMenu(
    {
      SUPPORT_CHAT_ENABLED: true,
      SUPPORT_EMAIL_ENABLED: true,
      SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'
    },
    true
  )
  const messageParabol = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    ({textContent}) => textContent === 'Message Parabol'
  )!
  await act(async () => {
    messageParabol.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications')
  expect(router.state.location.searchStr).toBe('?supportThread=new')
})
