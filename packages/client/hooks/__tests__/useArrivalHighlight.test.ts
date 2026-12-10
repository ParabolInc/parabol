import '../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider, useNavigate} from '@tanstack/react-router'
import type {Editor} from '@tiptap/core'
import {act, createElement} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../routing/__tests__/testRouter'
import {setPendingArrival, takePendingArrival} from '../../tiptap/blockMove/pendingArrivals'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import {clearBlockArrival, showBlockArrival} from '../../tiptap/extensions/BlockArrival'
import {findSyncedBlockPositions} from '../../tiptap/extensions/pageLinkBlock/findSyncedBlockPositions'
import {findMentionBlockPositions} from '../../tiptap/extensions/pageUserMention/findMentionBlockPositions'
import type {NavigateFn} from '../../types/relayMutations'
import {isArrivalPending, useArrivalHighlight} from '../useArrivalHighlight'

jest.mock('../../tiptap/extensions/BlockArrival', () => ({
  showBlockArrival: jest.fn(),
  clearBlockArrival: jest.fn()
}))
jest.mock('../../tiptap/extensions/pageLinkBlock/findSyncedBlockPositions', () => ({
  findSyncedBlockPositions: jest.fn()
}))
jest.mock('../../tiptap/extensions/pageUserMention/findMentionBlockPositions', () => ({
  findMentionBlockPositions: jest.fn()
}))
jest.mock('../../tiptap/blockMove/findMovedBlockPositions', () => ({
  findMovedBlockPositions: jest.fn(() => [42])
}))

let mockViewerId: string | null = 'user1'
jest.mock('../useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: mockViewerId})
}))

const mockFind = jest.mocked(findSyncedBlockPositions)
const mockFindMention = jest.mocked(findMentionBlockPositions)

let root: Root
let container: HTMLElement

let navigate: NavigateFn = async () => {}
const Probe = ({editor}: {editor: Editor}) => {
  useArrivalHighlight(editor, 'page:1')
  navigate = useNavigate()
  return null
}
const mount = async (editor: Editor, hash = '') => {
  const router = createTestRouter({
    initialEntry: `/pages/runbook-1${hash}`,
    routes: {'/pages/$pageSlug': createElement(Probe, {editor})}
  })
  await router.load()
  act(() => root.render(createElement(RouterProvider, {router})))
}
const navigateTo = (href: string) =>
  act(async () => {
    navigate({href})
    await new Promise((resolve) => setImmediate(resolve))
  })

const makeEditor = () => {
  const scrollIntoView = jest.fn()
  const dom = document.createElement('div')
  dom.scrollIntoView = scrollIntoView
  const listeners = new Set<() => void>()
  const editor = {
    isDestroyed: false,
    state: {doc: {}},
    view: {nodeDOM: jest.fn(() => dom), dom: document.createElement('div')},
    on: (_event: string, fn: () => void) => listeners.add(fn),
    off: (_event: string, fn: () => void) => listeners.delete(fn)
  }
  return {
    editor: editor as unknown as Editor,
    scrollIntoView,
    update: () => listeners.forEach((fn) => fn())
  }
}

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

beforeEach(() => {
  jest.clearAllMocks()
  mockViewerId = 'user1'
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  takePendingArrival('page:1')
  act(() => root.unmount())
  destroyTestRouters()
  container.remove()
})

test('highlights the synced block named in the URL', async () => {
  mockFind.mockReturnValue([5, 30])
  const {editor, scrollIntoView} = makeEditor()
  await mount(editor, '#synced-block-9')
  expect(mockFind).toHaveBeenCalledWith(editor.state.doc, 9)
  expect(showBlockArrival).toHaveBeenCalledWith(editor.view, [5])
  expect(scrollIntoView).toHaveBeenCalledWith({block: 'center'})
})

test('waits for the block to arrive in the doc', async () => {
  mockFind.mockReturnValue([])
  const {editor, update} = makeEditor()
  await mount(editor, '#synced-block-9')
  expect(showBlockArrival).not.toHaveBeenCalled()
  mockFind.mockReturnValue([7])
  act(update)
  expect(showBlockArrival).toHaveBeenCalledWith(editor.view, [7])
})

test('a pending move still wins', async () => {
  setPendingArrival('page:1', [{client: 1, clock: 1, snapshot: ''}])
  const {editor} = makeEditor()
  await mount(editor, '#synced-block-9')
  expect(mockFind).not.toHaveBeenCalled()
  expect(showBlockArrival).toHaveBeenCalledWith(editor.view, [42])
})

test('does nothing without a move or a block hash', async () => {
  const {editor} = makeEditor()
  await mount(editor)
  expect(showBlockArrival).not.toHaveBeenCalled()
  expect(clearBlockArrival).not.toHaveBeenCalled()
})

test('a new block hash on the open page highlights the new block', async () => {
  mockFind.mockReturnValue([5])
  const {editor} = makeEditor()
  await mount(editor)
  expect(showBlockArrival).not.toHaveBeenCalled()
  mockFind.mockReturnValue([11])
  await navigateTo('/pages/runbook-1#synced-block-4')
  expect(mockFind).toHaveBeenLastCalledWith(editor.state.doc, 4)
  expect(showBlockArrival).toHaveBeenLastCalledWith(editor.view, [11])
})

test('a pending move or a block hash keeps the caret out of the title', () => {
  expect(isArrivalPending('page:1', '#synced-block-9')).toBe(true)
  setPendingArrival('page:1', [{client: 1, clock: 1, snapshot: ''}])
  expect(isArrivalPending('page:1', '')).toBe(true)
  takePendingArrival('page:1')
  expect(isArrivalPending('page:1', '')).toBe(false)
})

test('#mention highlights the viewer’s mention block', async () => {
  mockFindMention.mockReturnValue([12])
  const {editor, scrollIntoView} = makeEditor()
  await mount(editor, '#mention')
  expect(mockFindMention).toHaveBeenCalledWith(editor.state.doc, 'user1')
  expect(mockFind).not.toHaveBeenCalled()
  expect(showBlockArrival).toHaveBeenCalledWith(editor.view, [12])
  expect(scrollIntoView).toHaveBeenCalledWith({block: 'center'})
})

test('#mention waits for the document to sync', async () => {
  mockFindMention.mockReturnValue([])
  const {editor, update} = makeEditor()
  await mount(editor, '#mention')
  expect(showBlockArrival).not.toHaveBeenCalled()
  mockFindMention.mockReturnValue([12])
  act(update)
  expect(showBlockArrival).toHaveBeenCalledWith(editor.view, [12])
})

test('#mention gives up quietly when there is no mention', async () => {
  jest.useFakeTimers({doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick']})
  const windowSetTimeout = jest
    .spyOn(happyWindow, 'setTimeout')
    .mockImplementation(
      (callback, delay) =>
        setTimeout(callback, delay) as unknown as ReturnType<typeof happyWindow.setTimeout>
    )
  const windowClearTimeout = jest
    .spyOn(happyWindow, 'clearTimeout')
    .mockImplementation(clearTimeout)
  try {
    mockFindMention.mockReturnValue([])
    const {editor, update} = makeEditor()
    await mount(editor, '#mention')
    act(() => jest.advanceTimersByTime(10_000))
    mockFindMention.mockReturnValue([12])
    act(update)
    expect(showBlockArrival).not.toHaveBeenCalled()
  } finally {
    windowSetTimeout.mockRestore()
    windowClearTimeout.mockRestore()
    jest.useRealTimers()
  }
})

test('#mention does nothing signed out', async () => {
  mockViewerId = null
  mockFindMention.mockReturnValue([12])
  const {editor, update} = makeEditor()
  await mount(editor, '#mention')
  act(update)
  expect(mockFindMention).not.toHaveBeenCalled()
  expect(showBlockArrival).not.toHaveBeenCalled()
})

test('a mention hash keeps the caret out of the title', () => {
  expect(isArrivalPending('page:1', '#mention')).toBe(true)
  expect(isArrivalPending('page:1', '#other')).toBe(false)
})
