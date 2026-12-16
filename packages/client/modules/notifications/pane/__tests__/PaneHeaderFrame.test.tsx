import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import PaneHeaderFrame from '../PaneHeaderFrame'

const mockBreakpoint = {isWide: true}

jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))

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

const renderFrame = (isWide: boolean) => {
  mockBreakpoint.isWide = isWide
  act(() =>
    root.render(
      <PaneHeaderFrame
        leading={<span data-testid='leading'>Tile</span>}
        heading='Sprint 41 Retro'
        subline='C Team · Retrospective · Nov 19'
      />
    )
  )
  return container.querySelector('h2')!
}

test('below 1024 px the heading takes focus when the frame mounts', () => {
  const heading = renderFrame(false)
  expect(heading.tabIndex).toBe(-1)
  expect(document.activeElement).toBe(heading)
})

test('at 1024 px and wider the heading leaves focus where it is', () => {
  const heading = renderFrame(true)
  expect(heading.tabIndex).toBe(-1)
  expect(document.activeElement).toBe(document.body)
})

test('lays out the leading element beside the heading and the subline', () => {
  const heading = renderFrame(true)
  const subline = container.querySelector('p')!
  const row = container.firstElementChild!
  expect(row.className.split(' ')).toEqual(expect.arrayContaining(['flex', 'items-start', 'gap-4']))
  expect(row.firstElementChild!.textContent).toBe('Tile')
  expect(heading.textContent).toBe('Sprint 41 Retro')
  expect(subline.textContent).toBe('C Team · Retrospective · Nov 19')
  expect(subline.className.split(' ')).toEqual(
    expect.arrayContaining(['wrap-break-word', 'text-fg-secondary', 'text-sm'])
  )
  expect(heading.parentElement!.className.split(' ')).toContain('min-w-0')
})
