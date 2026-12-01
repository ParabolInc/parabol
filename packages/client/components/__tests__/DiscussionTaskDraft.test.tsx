import '../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {AssigneeUser} from '../../modules/taskCard/components/TaskCardAssignMenu/TaskFooterUserAssigneeMenu'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import DiscussionTaskDraft from '../DiscussionTaskDraft'

const JORDAN = {id: 'u1', picture: 'jordan.png', preferredName: 'Jordan'}
const mockFocus = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../hooks/useAtmosphere', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../hooks/useTipTapTaskEditor', () => ({
  useTipTapTaskEditor: () => ({
    editor: {
      isEmpty: false,
      getJSON: () => ({type: 'doc', content: [{type: 'paragraph'}]}),
      commands: {focus: mockFocus}
    }
  })
}))
jest.mock('../TipTapEditor/TipTapEditor', () => ({TipTapEditor: () => <div />}))
jest.mock('../DiscussionTaskDraftSendRoot', () => ({__esModule: true, default: () => null}))
jest.mock('../DiscussionTaskDraftHint', () => ({
  __esModule: true,
  default: ({onCreate}: {onCreate: () => void}) => <button onClick={onCreate}>Create</button>
}))
jest.mock('../DiscussionTaskDraftOwner', () => ({
  __esModule: true,
  default: ({
    owner,
    onChange,
    onAssigned
  }: {
    owner: AssigneeUser
    onChange: (owner: AssigneeUser) => void
    onAssigned: () => void
  }) => (
    <button
      data-owner
      onClick={() => {
        onChange({id: 'u2', picture: 'sam.png', preferredName: 'Sam'})
        onAssigned()
      }}
    >
      {owner.preferredName}
    </button>
  )
}))

const onCreate = jest.fn()
let root: Root
let container: ReturnType<typeof happyWindow.document.createElement>

const renderDraft = () =>
  act(async () =>
    root.render(
      <DiscussionTaskDraft
        isOpen
        viewer={JORDAN}
        teamId='team1'
        onCancel={() => {}}
        onCreate={onCreate}
      />
    )
  )
const click = (el: {click: () => void}) =>
  act(async () => {
    el.click()
  })
const getCreate = () =>
  Array.from(container.querySelectorAll('button')).find((el) => el.textContent === 'Create')!
const getOwner = () => container.querySelector('[data-owner]') as unknown as HTMLButtonElement

beforeEach(() => {
  onCreate.mockReset()
  mockFocus.mockReset()
  container = happyWindow.document.createElement('div')
  happyWindow.document.body.appendChild(container)
  root = createRoot(container as unknown as Element)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('creates the task for the viewer by default', async () => {
  await renderDraft()
  expect(getOwner().textContent).toBe('Jordan')
  await click(getCreate())
  expect(onCreate).toHaveBeenCalledWith(expect.any(String), 'u1')
})

test('creates the task for the picked teammate', async () => {
  await renderDraft()
  await click(getOwner())
  expect(getOwner().textContent).toBe('Sam')
  expect(mockFocus).toHaveBeenCalledWith('end')
  await click(getCreate())
  expect(onCreate).toHaveBeenCalledWith(expect.any(String), 'u2')
})
