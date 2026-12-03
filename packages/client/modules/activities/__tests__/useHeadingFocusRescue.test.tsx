import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import useHeadingFocusRescue from '../useHeadingFocusRescue'

const HeadingProbe = (props: {isBarShown: boolean}) => {
  const headingRef = useHeadingFocusRescue(props.isBarShown)
  return (
    <h1 ref={headingRef} tabIndex={-1}>
      End idle meetings
    </h1>
  )
}

let mountedRoot: Root | null = null
let mountedContainer: HTMLElement | null = null

afterEach(() => {
  act(() => mountedRoot?.unmount())
  mountedContainer?.remove()
  mountedRoot = null
  mountedContainer = null
})

const renderProbe = (isBarShown: boolean) => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  mountedRoot = root
  mountedContainer = container
  const render = (nextIsBarShown: boolean) =>
    act(() => root.render(<HeadingProbe isBarShown={nextIsBarShown} />))
  render(isBarShown)
  return {container, render}
}

test('moves focus to the heading when the bar goes while focus was lost to the body', () => {
  const {container, render} = renderProbe(true)
  render(false)
  expect(document.activeElement).toBe(container.querySelector('h1'))
})

test('leaves focus alone when it is somewhere else, or when the bar was never shown', () => {
  const {container, render} = renderProbe(true)
  const otherButton = document.createElement('button')
  container.appendChild(otherButton)
  otherButton.focus()
  render(false)
  expect(document.activeElement).toBe(otherButton)
  otherButton.blur()
  render(false)
  expect(document.activeElement).toBe(document.body)
})
