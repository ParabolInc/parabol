import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationTeamCard from '../NotificationTeamCard'
import paneObjectCardClassName from '../paneObjectCardClassName'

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

test('draws the 40 px rounded tile, the name and its line', () => {
  act(() =>
    root.render(
      <NotificationTeamCard
        teamId='team1'
        teamName='Platform'
        meta='Invited by Ana Lopez · the invitation expires Dec 21'
      />
    )
  )
  const teamCard = container.firstElementChild!
  expect(teamCard.className).toContain(paneObjectCardClassName)
  const tileWrapper = teamCard.querySelector("[aria-hidden='true']")!
  const tile = tileWrapper.firstElementChild!
  expect(tile.textContent).toBe('PL')
  expect(tile.getAttribute('title')).toBe('Platform')
  expect(tile.className.split(' ')).toEqual(
    expect.arrayContaining(['mr-0', 'h-10', 'w-10', 'rounded-md', 'text-base'])
  )
  expect(tile.className.split(' ')).not.toEqual(expect.arrayContaining(['h-6', 'rounded-full']))
  const teamText = tileWrapper.nextElementSibling!
  expect(teamText.firstElementChild!.textContent).toBe('Platform')
  expect(teamText.lastElementChild!.textContent).toBe(
    'Invited by Ana Lopez · the invitation expires Dec 21'
  )
})
