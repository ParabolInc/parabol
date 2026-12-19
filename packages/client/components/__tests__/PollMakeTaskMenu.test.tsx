import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import PollMakeTaskMenu from '../Poll/PollMakeTaskMenu'

const tiedChoices = [
  {id: 'a', title: 'Pin the runner image'},
  {id: 'b', title: 'Add retries'}
]
const onPick = jest.fn()
let root: Root
let container: ReturnType<typeof happyWindow.document.createElement>

const getMenuItems = () =>
  Array.from(
    happyWindow.document.body.querySelectorAll('[role="menuitem"]')
  ) as unknown as HTMLElement[]

beforeEach(async () => {
  onPick.mockReset()
  container = happyWindow.document.createElement('div')
  happyWindow.document.body.appendChild(container)
  root = createRoot(container as unknown as Element)
  await act(async () =>
    root.render(<PollMakeTaskMenu choices={tiedChoices} isCreating={false} onPick={onPick} />)
  )
  const trigger = container.querySelector('button') as unknown as HTMLButtonElement
  await act(async () => {
    trigger.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}) as never
    )
  })
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('lists every tied choice', () => {
  expect(getMenuItems().map((item) => item.textContent)).toEqual([
    'Pin the runner image',
    'Add retries'
  ])
})

test('picking a tied choice makes its task', async () => {
  await act(async () => {
    getMenuItems()[1]!.click()
  })
  expect(onPick).toHaveBeenCalledWith('Add retries')
})
