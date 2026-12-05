import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import taskCardWidthClassName from '../../../taskCard/components/TaskCard/taskCardWidthClassName'
import TaskUnavailableCard from '../TaskUnavailableCard'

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

test('says the task was deleted or is private and offers nothing', () => {
  act(() => root.render(<TaskUnavailableCard />))
  expect(container.textContent).toBe('This task was deleted or is private')
  expect(container.querySelector('button')).toBeNull()
  expect(container.querySelector('a')).toBeNull()
  const mutedCardClassName = container.firstElementChild!.className
  expect(mutedCardClassName).toContain(taskCardWidthClassName)
  expect(mutedCardClassName).toContain('bg-surface-well')
  expect(mutedCardClassName).toContain('text-fg-secondary')
  expect(mutedCardClassName).toContain('min-h-[120px]')
  expect(mutedCardClassName).toContain('shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]')
})
