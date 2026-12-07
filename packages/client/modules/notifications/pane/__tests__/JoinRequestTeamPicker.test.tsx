import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {JoinRequestTeam} from '../../getJoinRequestState'
import JoinRequestTeamPicker from '../JoinRequestTeamPicker'
import paneListClassName from '../paneListClassName'

const mockToggle = jest.fn()

const teamsByName: JoinRequestTeam[] = [
  {id: 'team1', name: 'C Team', memberCount: 7, isRequesterOn: false},
  {id: 'team2', name: 'Demo', memberCount: 3, isRequesterOn: false},
  {id: 'team3', name: 'Growth', memberCount: 4, isRequesterOn: true},
  {id: 'team4', name: 'Platform', memberCount: 5, isRequesterOn: false}
]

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

test('labels the group and lists every team in order', () => {
  act(() =>
    root.render(
      <JoinRequestTeamPicker
        teams={teamsByName}
        requesterName='Kai Tanaka'
        pickedTeamIds={['team4']}
        onToggle={mockToggle}
      />
    )
  )
  const teamList = container.querySelector('ul')!
  expect(teamList.getAttribute('aria-label')).toBe('Teams to add Kai Tanaka to')
  expect(teamList.className).toBe(paneListClassName)
  const options = Array.from(teamList.children)
  expect(options.map((option) => option.tagName)).toEqual(['LI', 'LI', 'LI', 'LI'])
  expect(options.map((option) => option.querySelector('label')!.textContent)).toEqual([
    'C Team7 members',
    'Demo3 members',
    'GrowthKai Tanaka is already on Growth',
    'Platform5 members'
  ])
  expect(
    options.map((option) => option.querySelector('[role=checkbox]')!.getAttribute('aria-checked'))
  ).toEqual(['false', 'false', 'true', 'true'])
  act(() => options[1]!.querySelector<HTMLElement>('label span')!.click())
  expect(mockToggle).toHaveBeenCalledTimes(1)
  expect(mockToggle).toHaveBeenCalledWith('team2')
})
