import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import kbdClassName from '../../../components/kbdClassName'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationsHotkeyHint from '../NotificationsHotkeyHint'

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

test.each([
  {listName: 'notifications', line: 'Press J and K to move through notifications.'},
  {listName: 'History', line: 'Press J and K to move through History.'}
] as const)(
  'tells the viewer to press J and K through $listName, each key in a kbd, hidden below md and centred with a pane message',
  ({listName, line}) => {
    act(() => root.render(<NotificationsHotkeyHint listName={listName} />))
    const hint = container.firstElementChild!
    expect(hint.textContent).toBe(line)
    expect(hint.className).toBe('mt-6 hidden text-fg-muted text-xs md:mb-auto md:block')
    const keys = Array.from(hint.querySelectorAll('kbd'))
    expect(keys.map(({textContent}) => textContent)).toEqual(['J', 'K'])
    expect(keys.map(({className}) => className)).toEqual([kbdClassName, kbdClassName])
  }
)
