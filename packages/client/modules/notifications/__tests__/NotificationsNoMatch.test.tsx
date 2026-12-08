import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationsNoMatch from '../NotificationsNoMatch'

const onClear = jest.fn()

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onClear.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('shows the message it is given and a button named for the clear label', async () => {
  await act(async () =>
    root.render(
      <NotificationsNoMatch
        message='Nothing in History matches'
        clearLabel='Clear filters'
        onClear={onClear}
      />
    )
  )
  expect(container.querySelector('p')!.textContent).toBe('Nothing in History matches')
  const clearButton = container.querySelector('button')!
  expect(clearButton.textContent).toBe('Clear filters')
  await act(async () => clearButton.click())
  expect(onClear).toHaveBeenCalledTimes(1)
})
