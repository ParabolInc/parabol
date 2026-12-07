import '../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import SendCommentButton, {type CommentSubmitState} from '../SendCommentButton'

let root: Root
let container: HTMLElement
const onSubmit = jest.fn()

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onSubmit.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderButton = (commentSubmitState: CommentSubmitState) =>
  act(async () =>
    root.render(
      <TooltipProvider>
        <SendCommentButton commentSubmitState={commentSubmitState} onSubmit={onSubmit} />
      </TooltipProvider>
    )
  )
const sendButton = () => container.querySelector('button')!

test('is named Send comment', async () => {
  await renderButton('typing')
  expect(container.querySelector('button[aria-label="Send comment"]')).toBe(sendButton())
})

test('is disabled while the box is empty', async () => {
  await renderButton('idle')
  expect(sendButton().disabled).toBe(true)
})

test('sends when there is something to send', async () => {
  await renderButton('typing')
  expect(sendButton().disabled).toBe(false)
  await act(async () => sendButton().click())
  expect(onSubmit).toHaveBeenCalledTimes(1)
})
