import '../../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PreloadedQuery} from 'react-relay'
import type {TaskFooterUserAssigneeMenuQuery} from '../../../../../__generated__/TaskFooterUserAssigneeMenuQuery.graphql'
import {happyWindow} from '../../../../../tiptap/extensions/__tests__/installHappyDom'
import TaskFooterUserAssigneeMenu from '../TaskFooterUserAssigneeMenu'

const JORDAN = {id: 'u1', picture: 'jordan.png', preferredName: 'Jordan'}
const SAM = {id: 'u2', picture: 'sam.png', preferredName: 'Sam'}
const ANA = {id: 'u3', picture: 'ana.png', preferredName: 'Ana'}
const mockData = {
  viewer: {
    id: 'u1',
    team: {
      teamId: 'team1',
      teamMembers: [JORDAN, SAM, ANA].map((user) => ({id: `team1::${user.id}`, user}))
    }
  }
}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  usePreloadedQuery: () => mockData
}))
jest.mock('../../../../../ui/Menu/MenuItem', () => ({
  MenuItem: ({children, onClick}: {children: ReactNode; onClick: () => void}) => (
    <button onClick={onClick}>{children}</button>
  )
}))

const queryRef = {} as PreloadedQuery<TaskFooterUserAssigneeMenuQuery>
const onAssign = jest.fn()
let root: Root
let container: ReturnType<typeof happyWindow.document.createElement>

const renderMenu = (ownerId: string | null) =>
  act(async () =>
    root.render(
      <TaskFooterUserAssigneeMenu queryRef={queryRef} ownerId={ownerId} onAssign={onAssign} />
    )
  )
const getButton = (name: string) =>
  Array.from(container.querySelectorAll('button')).find((el) => el.textContent === name)

beforeEach(() => {
  onAssign.mockReset()
  container = happyWindow.document.createElement('div')
  happyWindow.document.body.appendChild(container)
  root = createRoot(container as unknown as Element)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('lists teammates other than the owner', async () => {
  await renderMenu('u1')
  expect(getButton('Sam')).toBeTruthy()
  expect(getButton('Ana')).toBeTruthy()
  expect(getButton('Jordan')).toBeUndefined()
})

test('picking a teammate reports them', async () => {
  await renderMenu('u1')
  await act(async () => {
    getButton('Sam')!.click()
  })
  expect(onAssign).toHaveBeenCalledWith(SAM)
})
