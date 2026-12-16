import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import TeamPromptReplyButton from '../TeamPromptReplyButton'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  __esModule: true,
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../TeamPromptRepliesAvatarList', () => ({
  __esModule: true,
  default: () => null
}))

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

const renderReplyButton = (replyCount: number) => {
  const edges = Array.from({length: replyCount}, () => ({}))
  act(() => {
    root.render(<TeamPromptReplyButton edgesRef={edges as never} onReply={() => undefined} />)
  })
  return container.querySelector('button')!
}

describe('TeamPromptReplyButton', () => {
  it("writes Reply in the app's link colour", () => {
    const button = renderReplyButton(0)
    expect(button.textContent).toBe('Reply')
    expect(button.classList.contains('text-accent-strong')).toBe(true)
    expect(button.classList.contains('text-accent')).toBe(false)
  })

  it('counts the replies', () => {
    const button = renderReplyButton(2)
    expect(button.textContent).toBe('2 Replies')
  })
})
