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
const growthTeamKaiIsOn: JoinRequestTeam = {
  id: 'team2',
  name: 'Growth',
  memberCount: 4,
  isRequesterOn: true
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
const optionDetail = () => optionLabel().querySelector<HTMLElement>(':scope > span:last-child')!

test('a click on the name toggles the box', () => {
  renderOption(platformTeam)
  expect(container.querySelector('ul > li')!.className).toBe('flex items-center gap-3 px-4 py-2.5')
  expect(checkbox().getAttribute('aria-checked')).toBe('false')
  expect(checkbox().disabled).toBe(false)
  expect(optionLabel().getAttribute('for')).toBe(checkbox().id)
  expect(optionLabel().className).toContain('cursor-pointer')
  act(() => teamName().click())
  expect(mockToggle).toHaveBeenCalledTimes(1)
  renderOption(platformTeam, true)
  expect(checkbox().getAttribute('aria-checked')).toBe('true')
  act(() => checkbox().click())
  expect(mockToggle).toHaveBeenCalledTimes(2)
})

test.each([
  {memberCount: 1, countLabel: '1 member'},
  {memberCount: 7, countLabel: '7 members'}
])("counts the team's members: $countLabel", ({memberCount, countLabel}) => {
  renderOption({...platformTeam, memberCount})
  expect(teamName().textContent).toBe('Platform')
  expect(optionDetail().textContent).toBe(countLabel)
  expect(optionDetail().className).toContain('text-fg-muted')
  expect(teamName().className.split(' ')).not.toContain('opacity-50')
})

const longTeamName = 'N12 Partner Integrations and Developer Experiences'

test('the member count never breaks, and a long name wraps in the space beside it', () => {
  renderOption({...platformTeam, name: longTeamName, memberCount: 2})
  expect(optionDetail().textContent).toBe('2 members')
  expect(optionDetail().className.split(' ')).toContain('shrink-0')
  expect(teamName().textContent).toBe(longTeamName)
  expect(teamName().className.split(' ')).toEqual(
    expect.arrayContaining(['wrap-break-word', 'min-w-0'])
  )
})

test('beside the already-on words, a name keeps its longest word whole unless it is wider than half the row', () => {
  const kaiLongEmail = 'kai-longemailrequesterwithanunbrokenaddressthatkeepsonrunning@acme.co'
  act(() =>
    root.render(
      <ul>
        <JoinRequestTeamOption
          team={{...growthTeamKaiIsOn, name: 'N12 Ventures'}}
          requesterName={kaiLongEmail}
          isPicked={false}
          onToggle={mockToggle}
        />
      </ul>
    )
  )
  expect(optionDetail().textContent).toBe(`${kaiLongEmail} is already on N12 Ventures`)
  expect(optionDetail().className.split(' ')).toEqual(
    expect.arrayContaining(['wrap-break-word', 'min-w-0'])
  )
  expect(optionDetail().className.split(' ')).not.toContain('shrink-0')
  const nameClasses = teamName().className.split(' ')
  expect(nameClasses).toEqual(expect.arrayContaining(['wrap-break-word', 'max-w-1/2']))
  expect(nameClasses).not.toContain('min-w-0')
})

test('a team the requester is already on is checked, disabled and says so', () => {
  renderOption(growthTeamKaiIsOn)
  expect(checkbox().getAttribute('aria-checked')).toBe('true')
  expect(checkbox().disabled).toBe(true)
  expect(teamName().textContent).toBe('Growth')
  expect(teamName().className.split(' ')).toContain('opacity-50')
  expect(optionDetail().textContent).toBe('Kai is already on Growth')
  expect(optionDetail().className).toContain('text-fg-secondary')
  expect(optionDetail().className.split(' ')).toContain('wrap-break-word')
  expect(optionDetail().closest('.opacity-50')).toBeNull()
  expect(container.textContent).not.toContain('member')
  expect(optionLabel().className).toContain('cursor-default')
  act(() => teamName().click())
  expect(mockToggle).not.toHaveBeenCalled()
})
