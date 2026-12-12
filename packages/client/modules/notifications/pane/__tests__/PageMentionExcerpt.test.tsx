import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import PageMentionExcerpt from '../PageMentionExcerpt'

const mockBlocks = {isLoading: false}
const mockRenderBlocks = jest.fn()

jest.mock('../../../../components/ErrorBoundary', () => ({
  __esModule: true,
  default: ({children}: {children: ReactNode}) => children
}))
jest.mock('../PageMentionExcerptBlocks', () => ({
  __esModule: true,
  default: ({markdown}: {markdown: string}) => {
    mockRenderBlocks(markdown)
    if (mockBlocks.isLoading) throw new Promise(() => {})
    return jest.requireActual('react').createElement('div', {'data-markdown': markdown})
  }
}))

const blocksSpace = '<div class="h-[22px]"></div>'

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockBlocks.isLoading = false
  mockRenderBlocks.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderExcerpt = async (excerpt: string | null) => {
  await act(async () => {
    root.render(<PageMentionExcerpt excerpt={excerpt} />)
    await sleep(10)
  })
}

test('hands the excerpt to the blocks', async () => {
  const excerpt = 'The platform lands in Now.\n\nTimeline retros: [@ id="u1" label="Jordan"] go.'
  await renderExcerpt(excerpt)
  expect(container.querySelector('[data-markdown]')!.getAttribute('data-markdown')).toBe(excerpt)
})

test("holds one line of the excerpt's space while it loads", async () => {
  mockBlocks.isLoading = true
  await renderExcerpt('Timeline retros: [@ id="u1" label="Jordan"] go.')
  expect(container.innerHTML).toBe(blocksSpace)
})

test('says the mention was removed when the excerpt is null', async () => {
  mockBlocks.isLoading = true
  await renderExcerpt(null)
  expect(container.textContent).toBe('The mention was removed from this Page.')
  expect(mockRenderBlocks).not.toHaveBeenCalled()
})

test('the removed-mention line sits straight under the breadcrumb', async () => {
  await renderExcerpt(null)
  expect(container.innerHTML).toBe(
    '<p class="m-0 text-fg-secondary text-sm">The mention was removed from this Page.</p>'
  )
})
