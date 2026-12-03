import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import IdleMeetingsConfirm from '../IdleMeetingsConfirm'

const confirmCopy = {
  title: 'End 2 meetings?',
  lines: ['Each one closes for its team and sends its summary. You can’t undo this.'],
  yesLabel: 'Yes, end 2 meetings'
}

let mountedRoot: Root | null = null
let mountedContainer: HTMLElement | null = null

afterEach(() => {
  act(() => mountedRoot?.unmount())
  mountedContainer?.remove()
  mountedRoot = null
  mountedContainer = null
})

const renderConfirm = () => {
  const onCancel = jest.fn()
  const onConfirm = jest.fn()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mountedRoot = root
  mountedContainer = container
  act(() =>
    root.render(
      <IdleMeetingsConfirm
        confirmCopy={confirmCopy}
        isRereading={false}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    )
  )
  const yesButton = [...container.querySelectorAll('button')].find(
    ({textContent}) => textContent === confirmCopy.yesLabel
  )!
  return {onCancel, onConfirm, yesButton}
}

test('focuses Cancel when the bar asks', () => {
  renderConfirm()
  expect(document.activeElement?.textContent).toBe('Cancel')
})

test('Escape cancels', () => {
  const {onCancel} = renderConfirm()
  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))
  })
  expect(onCancel).toHaveBeenCalledTimes(1)
})

const pressEscape = (isComposing: boolean, isHandled: boolean) => {
  const escapeEvent = new KeyboardEvent('keydown', {
    key: 'Escape',
    isComposing,
    bubbles: true,
    cancelable: true
  })
  if (isHandled) escapeEvent.preventDefault()
  act(() => {
    document.dispatchEvent(escapeEvent)
  })
}

test('Escape that another layer already handled does not cancel', () => {
  const {onCancel} = renderConfirm()
  pressEscape(false, true)
  expect(onCancel).not.toHaveBeenCalled()
})

test('Escape pressed while composing text does not cancel', () => {
  const {onCancel} = renderConfirm()
  pressEscape(true, false)
  expect(onCancel).not.toHaveBeenCalled()
})

test('keeps focus on Cancel through the second mousedown of a double click', () => {
  const {yesButton} = renderConfirm()
  const mouseDown = (detail: number) => {
    const mouseDownEvent = new MouseEvent('mousedown', {detail, bubbles: true, cancelable: true})
    act(() => {
      yesButton.dispatchEvent(mouseDownEvent)
    })
    return mouseDownEvent
  }
  expect(mouseDown(1).defaultPrevented).toBe(false)
  expect(mouseDown(2).defaultPrevented).toBe(true)
  expect(document.activeElement?.textContent).toBe('Cancel')
})

test('ignores the second click of a double click, which began on End', () => {
  const {onConfirm, yesButton} = renderConfirm()
  act(() => {
    yesButton.dispatchEvent(new MouseEvent('click', {detail: 2, bubbles: true}))
  })
  expect(onConfirm).not.toHaveBeenCalled()
})

test('a single click or a key press confirms', () => {
  const {onConfirm, yesButton} = renderConfirm()
  act(() => {
    yesButton.dispatchEvent(new MouseEvent('click', {detail: 1, bubbles: true}))
  })
  act(() => {
    yesButton.dispatchEvent(new MouseEvent('click', {detail: 0, bubbles: true}))
  })
  expect(onConfirm).toHaveBeenCalledTimes(2)
})
