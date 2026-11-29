import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {Menu} from '../../ui/Menu/Menu'
import TopBarHelpMenu from '../TopBarHelpMenu'

interface SupportAction {
  SUPPORT_CHAT_ENABLED: boolean
  SUPPORT_EMAIL_ENABLED: boolean
  SUPPORT_EMAIL_ADDRESS: string
}

let container: HTMLDivElement
let root: Root

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const openMenu = (action: SupportAction) => {
  Object.assign(happyWindow, {__ACTION__: action})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <Menu trigger={<button type='button'>Help</button>}>
        <TopBarHelpMenu toggleShortcuts={() => {}} />
      </Menu>
    )
  })
  const trigger = container.querySelector('button')!
  act(() => {
    trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))
  })
  return document.body.querySelector<HTMLElement>('[role="menu"]')!
}

const labels = (menu: HTMLElement) =>
  Array.from(menu.querySelectorAll('[role="menuitem"]')).map((item) => item.textContent)

test.each([
  {chat: true, mail: true},
  {chat: false, mail: true},
  {chat: true, mail: false},
  {chat: false, mail: false}
])('chat $chat, mail $mail', ({chat, mail}) => {
  const menu = openMenu({
    SUPPORT_CHAT_ENABLED: chat,
    SUPPORT_EMAIL_ENABLED: mail,
    SUPPORT_EMAIL_ADDRESS: 'support@parabol.co'
  })
  const rowLabels = labels(menu)
  expect(rowLabels).not.toContain('Get help')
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
})

test('SUPPORT_EMAIL_ADDRESS sets the mailto target', () => {
  const menu = openMenu({
    SUPPORT_CHAT_ENABLED: false,
    SUPPORT_EMAIL_ENABLED: true,
    SUPPORT_EMAIL_ADDRESS: 'admins@acme.test'
  })
  const anchor = menu.querySelector('a[href^="mailto:"]')!
  expect(anchor.getAttribute('href')).toBe('mailto:admins@acme.test')
})
