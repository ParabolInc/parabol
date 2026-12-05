import '../../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import TaskCardStatusLabel from '../TaskCardStatusLabel'

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('writes the status in secondary text', async () => {
  await act(async () => root.render(<TaskCardStatusLabel status='stuck' tags={[]} />))
  const statusLabel = container.querySelector('span')!
  expect(statusLabel.textContent).toBe('Stuck')
  expect(statusLabel.className.split(' ')).toContain('text-fg-secondary')
})
