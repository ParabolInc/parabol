import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import DiscussionComposerTabs, {type DiscussionComposerTab} from '../DiscussionComposerTabs'

const happyWindow = new Window({url: 'https://parabol.test/'})
let root: Root
let container: ReturnType<typeof happyWindow.document.createElement>
const onChange = jest.fn()

const render = async (
  activeTab: DiscussionComposerTab,
  {isTaskDisabled = false, isPollDisabled = false, isPollShown = false} = {}
) => {
  await act(async () =>
    root.render(
      <DiscussionComposerTabs
        activeTab={activeTab}
        isTaskDisabled={isTaskDisabled}
        isPollDisabled={isPollDisabled}
        isPollShown={isPollShown}
        onChange={onChange}
      />
    )
  )
}
const getTab = (name: DiscussionComposerTab) =>
  container.querySelector(`[data-tab="${name}"]`) as unknown as HTMLButtonElement
const focusAndPress = async (name: DiscussionComposerTab, key: string) => {
  getTab(name).focus()
  await pressKey(getTab(name), key)
}
const pressKey = async (tab: HTMLButtonElement, key: string) => {
  await act(async () => {
    tab.dispatchEvent(new happyWindow.KeyboardEvent('keydown', {key, bubbles: true}) as never)
  })
}

beforeAll(() => {
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    window: happyWindow,
    document: happyWindow.document
  })
})

beforeEach(() => {
  onChange.mockReset()
  container = happyWindow.document.createElement('div')
  happyWindow.document.body.appendChild(container)
  root = createRoot(container as unknown as Element)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('Comment is selected and the only tab in the tab order', async () => {
  await render('comment')
  expect(getTab('comment').getAttribute('aria-selected')).toBe('true')
  expect(getTab('comment').tabIndex).toBe(0)
  expect(getTab('task').tabIndex).toBe(-1)
})

test('arrow keys move focus between tabs without opening one', async () => {
  await render('comment')
  getTab('comment').focus()
  await pressKey(getTab('comment'), 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('task'))
  await pressKey(getTab('task'), 'ArrowLeft')
  expect(happyWindow.document.activeElement).toBe(getTab('comment'))
  expect(onChange).not.toHaveBeenCalled()
})

test('clicking a tab opens it', async () => {
  await render('comment')
  await act(async () => getTab('task').click())
  expect(onChange).toHaveBeenCalledWith('task')
})

test('a disabled Task tab is skipped by the arrow keys', async () => {
  await render('comment', {isTaskDisabled: true})
  getTab('comment').focus()
  await pressKey(getTab('comment'), 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('comment'))
  expect(getTab('task').disabled).toBe(true)
})

test('the Poll tab does not render while isPollShown is false', async () => {
  await render('comment')
  expect(getTab('poll')).toBeNull()
  expect(container.querySelectorAll('[role="tab"]')).toHaveLength(2)
})

test('the Poll tab renders after Task when isPollShown is true', async () => {
  await render('comment', {isPollShown: true})
  const tabNames = Array.from(container.querySelectorAll('[role="tab"]')).map(
    (tab) => (tab as unknown as HTMLElement).dataset.tab
  )
  expect(tabNames).toEqual(['comment', 'task', 'poll'])
  expect(getTab('poll').textContent).toBe('Poll')
})

test('the open Poll tab is the only tab in the tab order', async () => {
  await render('poll', {isPollShown: true})
  expect(getTab('poll').getAttribute('aria-selected')).toBe('true')
  expect(getTab('poll').tabIndex).toBe(0)
  expect(getTab('comment').tabIndex).toBe(-1)
  expect(getTab('task').tabIndex).toBe(-1)
})

test('clicking the Poll tab opens it', async () => {
  await render('comment', {isPollShown: true})
  await act(async () => getTab('poll').click())
  expect(onChange).toHaveBeenCalledWith('poll')
})

test('arrow keys walk Comment, Task and Poll in order and wrap around', async () => {
  await render('comment', {isPollShown: true})
  await focusAndPress('comment', 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('task'))
  await pressKey(getTab('task'), 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('poll'))
  await pressKey(getTab('poll'), 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('comment'))
  await pressKey(getTab('comment'), 'ArrowLeft')
  expect(happyWindow.document.activeElement).toBe(getTab('poll'))
  await pressKey(getTab('poll'), 'ArrowLeft')
  expect(happyWindow.document.activeElement).toBe(getTab('task'))
  expect(onChange).not.toHaveBeenCalled()
})

test('arrow keys skip a disabled Task tab and still reach Poll', async () => {
  await render('comment', {isTaskDisabled: true, isPollShown: true})
  await focusAndPress('comment', 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('poll'))
  await pressKey(getTab('poll'), 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('comment'))
})

test('arrow keys skip the Poll tab while it is hidden', async () => {
  await render('comment')
  await focusAndPress('comment', 'ArrowLeft')
  expect(happyWindow.document.activeElement).toBe(getTab('task'))
  await pressKey(getTab('task'), 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('comment'))
})

test('a disabled Poll tab is shown but skipped by arrow keys', async () => {
  await render('comment', {isPollDisabled: true, isPollShown: true})
  expect(getTab('poll').disabled).toBe(true)
  await focusAndPress('comment', 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('task'))
  await pressKey(getTab('task'), 'ArrowRight')
  expect(happyWindow.document.activeElement).toBe(getTab('comment'))
})
