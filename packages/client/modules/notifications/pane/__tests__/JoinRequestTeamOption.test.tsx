import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {JoinRequestTeam} from '../../getJoinRequestState'
import JoinRequestTeamOption from '../JoinRequestTeamOption'

const mockToggle = jest.fn()

const platformTeam: JoinRequestTeam = {
  id: 'team1',
  name: 'Platform',
  memberCount: 5,
  isRequesterOn: false
}

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockToggle.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderOption = (team: JoinRequestTeam, isPicked = false) => {
  act(() =>
    root.render(
      <ul>
        <JoinRequestTeamOption
          team={team}
          requesterName='Kai'
          isPicked={isPicked}
          onToggle={mockToggle}
        />
      </ul>
    )
  )
}

const checkbox = () => container.querySelector<HTMLButtonElement>('[role=checkbox]')!
const optionLabel = () => container.querySelector('label')!
const teamName = () => optionLabel().querySelector<HTMLElement>(':scope > span:first-child')!

test('a click on the name toggles the box', () => {
  renderOption(platformTeam)
  expect(checkbox().getAttribute('aria-checked')).toBe('false')
  expect(checkbox().disabled).toBe(false)
  expect(optionLabel().getAttribute('for')).toBe(checkbox().id)
  act(() => teamName().click())
  expect(mockToggle).toHaveBeenCalledTimes(1)
  renderOption(platformTeam, true)
  expect(checkbox().getAttribute('aria-checked')).toBe('true')
  act(() => checkbox().click())
  expect(mockToggle).toHaveBeenCalledTimes(2)
})
