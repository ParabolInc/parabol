import '../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import DiscussionThreadFilter from '../DiscussionThreadFilter'

const PILL_CLASS_NAME =
  'inline-flex h-7 items-center gap-1 rounded-md border border-hairline-strong px-2.5 font-semibold text-fg-secondary text-xs leading-4 not-aria-pressed:hover:bg-surface-hover aria-pressed:border-surface-selected aria-pressed:bg-surface-selected aria-pressed:text-fg-selected'

const GOLD_PILL_CLASS_NAME =
  'inline-flex h-7 items-center gap-1 rounded-md border px-2.5 font-semibold text-xs leading-4 aria-pressed:border-surface-selected aria-pressed:bg-surface-selected aria-pressed:text-fg-selected border-gold-300 bg-gold-100 text-gold-700 not-aria-pressed:hover:bg-gold-100 dark:border-gold-500/45 dark:bg-gold-500/20 dark:text-gold-200 dark:not-aria-pressed:hover:bg-gold-500/20'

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

const renderFilter = async (peopleCommentCount: number | null, value: 'all' | 'tasks') => {
  await act(async () =>
    root.render(
      <RadixTooltip.Provider>
        <DiscussionThreadFilter
          allCount={5}
          taskCount={2}
          peopleCommentCount={peopleCommentCount}
          value={value}
          onChange={jest.fn()}
        />
      </RadixTooltip.Provider>
    )
  )
  return Array.from(container.querySelectorAll('button'))
}

test('both pills keep the same class string while nothing is flagged', async () => {
  const [allPill, tasksPill] = await renderFilter(null, 'all')
  expect(allPill!.className).toBe(PILL_CLASS_NAME)
  expect(tasksPill!.className).toBe(PILL_CLASS_NAME)
})

test('the Tasks pill keeps its gold class string after people comment with no task yet', async () => {
  const [allPill, tasksPill] = await renderFilter(3, 'all')
  expect(allPill!.className).toBe(PILL_CLASS_NAME)
  expect(tasksPill!.className).toBe(GOLD_PILL_CLASS_NAME)
})
