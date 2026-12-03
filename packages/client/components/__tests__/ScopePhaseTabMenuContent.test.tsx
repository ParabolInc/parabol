import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {Menu} from '../../ui/Menu/Menu'
import type ScopePhaseTab from '../ScopePhaseTab'
import ScopePhaseTabMenuContent from '../ScopePhaseTabMenuContent'

const makeTab = (key: string, title: string): ScopePhaseTab => ({
  key,
  title,
  isConnected: false,
  icon: null,
  keywords: [],
  menuStatus: null,
  renderPanel: () => null
})

const TABS = [makeTab('jira', 'Jira'), makeTab('github', 'GitHub'), makeTab('gitlab', 'GitLab')]

const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

let root: Root | undefined
let onPick: jest.Mock

const pressKey = async (key: string) => {
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
    await tick()
  })
}

const openMenu = async () => {
  onPick = jest.fn()
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => {
    root = createRoot(host)
    root.render(
      <Menu trigger={<button type='button'>More</button>}>
        <ScopePhaseTabMenuContent tabs={TABS} onPick={onPick} />
      </Menu>
    )
  })
  const trigger = host.querySelector('button')!
  await act(async () => trigger.focus())
  await pressKey('Enter')
  await act(async () => {
    await tick(60)
  })
}

const search = () =>
  document.querySelector<HTMLInputElement>('input[placeholder="Filter integrations"]')!

afterEach(async () => {
  await act(async () => {
    root?.unmount()
    root = undefined
    await tick()
  })
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test('arrows move the highlight while focus stays in the filter, and Enter picks it', async () => {
  await openMenu()
  await pressKey('ArrowDown')
  await pressKey('ArrowDown')
  expect(document.activeElement === search()).toBe(true)
  await pressKey('Enter')
  expect(onPick).toHaveBeenCalledWith('github')
})
