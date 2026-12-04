import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import EmptyDiscussionIllustration from '../../../../static/images/illustrations/discussions.png'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import DiscussionThreadListEmptyState from '../DiscussionThreadListEmptyState'

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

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

const expectedMarkup = (message: string) =>
  `<div class="m-auto flex min-h-0 flex-col px-6 py-3">` +
  `<div class="mx-auto my-[14px] w-40 text-center min-[380px]:w-[260px]">` +
  `<img class="h-auto w-4/5 dark:brightness-[.94]" alt="" src="${EmptyDiscussionIllustration}">` +
  `</div>` +
  `<div class="text-center text-fg-secondary text-sm leading-5">${message}</div>` +
  `</div>`

test.each([
  {
    allowTasks: true,
    isReadOnly: false,
    message: 'Start the conversation or add takeaway task cards to capture next steps.'
  },
  {allowTasks: false, isReadOnly: false, message: 'Start the conversation to capture next steps.'},
  {allowTasks: true, isReadOnly: true, message: 'No comments or tasks were added here'},
  {allowTasks: false, isReadOnly: true, message: 'No comments were added here'}
])(
  'draws the illustration and its message when allowTasks=$allowTasks and isReadOnly=$isReadOnly',
  ({allowTasks, isReadOnly, message}) => {
    act(() =>
      root.render(
        <DiscussionThreadListEmptyState allowTasks={allowTasks} isReadOnly={isReadOnly} />
      )
    )
    expect(container.innerHTML).toBe(expectedMarkup(message))
  }
)
