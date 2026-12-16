import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import MeetingTypeIconTile from '../MeetingTypeIconTile'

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

const renderIconClasses = (iconClassName?: string) => {
  act(() =>
    root.render(
      <MeetingTypeIconTile
        meetingType='retrospective'
        className='size-7'
        iconClassName={iconClassName}
      />
    )
  )
  return container.querySelector('svg')!.getAttribute('class')!.split(' ')
}

test('draws its icon at text-base when no icon size is given', () => {
  const iconClasses = renderIconClasses()
  expect(iconClasses).toContain('text-base')
  expect(iconClasses).not.toContain('text-xl')
})

test('draws its icon at the given size instead of text-base', () => {
  const iconClasses = renderIconClasses('text-xl')
  expect(iconClasses).toContain('text-xl')
  expect(iconClasses).not.toContain('text-base')
})
