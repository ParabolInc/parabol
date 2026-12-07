import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {TeamPickerMenuContent_teams$key} from '../../../__generated__/TeamPickerMenuContent_teams.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {Menu} from '../../../ui/Menu/Menu'
import TeamPickerMenuContent from '../TeamPickerMenuContent'

interface MockTeam {
  id: string
  name: string
  orgId: string
  organization: {name: string}
}

let mockTeams: MockTeam[]

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockTeams
}))

const MENU_CONTENT_CLASS_NAME =
  'my-0.5 min-w-[200px] max-w-[400px] rounded-md shadow-[var(--shadow-card-raised)] outline-hidden data-[side=bottom]:animate-slide-down data-[side=top]:animate-slide-up bg-surface-modal z-50 flex max-h-80 w-88 flex-col overflow-hidden py-0'

const teamsRef = {} as TeamPickerMenuContent_teams$key

const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

let root: Root | undefined

const makeTeams = (teamCount: number): MockTeam[] =>
  Array.from({length: teamCount}, (_, index) => ({
    id: `team${index}`,
    name: `Team ${index}`,
    orgId: 'org1',
    organization: {name: 'Acme'}
  }))

const openMenu = async (teamCount: number) => {
  mockTeams = makeTeams(teamCount)
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => {
    root = createRoot(host)
    root.render(
      <Menu trigger={<button type='button'>Teams</button>}>
        <TeamPickerMenuContent teamsRef={teamsRef} selectedTeamIds={[]} onSelectTeam={jest.fn()} />
      </Menu>
    )
  })
  await act(async () => host.querySelector('button')!.focus())
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
    await tick(60)
  })
}

afterEach(async () => {
  await act(async () => {
    root?.unmount()
    root = undefined
    await tick()
  })
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test('the menu keeps its frame classes', async () => {
  await openMenu(3)
  expect(document.querySelector('[role="menu"]')!.className).toBe(MENU_CONTENT_CLASS_NAME)
})

test('searches past 8 teams and not at 8', async () => {
  await openMenu(8)
  expect(document.querySelector('input[name="search"]')).toBeNull()
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  await openMenu(9)
  expect(document.querySelector('input[name="search"]')).not.toBeNull()
})
