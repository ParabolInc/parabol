import '../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {AssigneeUser} from '../../modules/taskCard/components/TaskCardAssignMenu/TaskFooterUserAssigneeMenu'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import DiscussionTaskDraftOwner from '../DiscussionTaskDraftOwner'

const JORDAN = {id: 'u1', picture: 'jordan.png', preferredName: 'Jordan'}
const SAM = {id: 'u2', picture: 'sam.png', preferredName: 'Sam'}

jest.mock('../DiscussionTaskDraftOwnerMenuRoot', () => {
  const {MenuItem} = jest.requireActual('../../ui/Menu/MenuItem')
  return {
    __esModule: true,
    default: ({onAssign}: {onAssign: (user: AssigneeUser) => void}) => (
      <MenuItem onClick={() => onAssign({id: 'u2', picture: 'sam.png', preferredName: 'Sam'})}>
        Sam
      </MenuItem>
    )
  }
})

const onChange = jest.fn()
const onAssigned = jest.fn()
let root: Root
let container: ReturnType<typeof happyWindow.document.createElement>

const renderOwner = () =>
  act(async () =>
    root.render(
      <TooltipProvider>
        <DiscussionTaskDraftOwner
          owner={JORDAN}
          teamId='team1'
          onChange={onChange}
          onAssigned={onAssigned}
        />
      </TooltipProvider>
    )
  )
const getTrigger = () =>
  container.querySelector(
    'button[aria-label^="Assign this task to a teammate"]'
  ) as unknown as HTMLButtonElement
const pressKey = (target: {dispatchEvent: (event: never) => boolean}, key: string) =>
  act(async () => {
    target.dispatchEvent(new happyWindow.KeyboardEvent('keydown', {key, bubbles: true}) as never)
  })
const flushFocusReturn = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
const getMenuItem = (name: string) =>
  Array.from(happyWindow.document.body.querySelectorAll('[role="menuitem"]')).find(
    (el) => el.textContent === name
  ) as HTMLElement | undefined

beforeEach(() => {
  onChange.mockReset()
  onAssigned.mockReset()
  container = happyWindow.document.createElement('div')
  happyWindow.document.body.appendChild(container)
  root = createRoot(container as unknown as Element)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('shows the current owner', async () => {
  await renderOwner()
  const trigger = getTrigger()
  expect(trigger.textContent).toContain('Jordan')
  expect(trigger.querySelector('img')?.getAttribute('src')).toBe('jordan.png')
})

test('names the current owner to screen readers', async () => {
  await renderOwner()
  expect(getTrigger().getAttribute('aria-label')).toBe(
    'Assign this task to a teammate, currently Jordan'
  )
})

test('picking a teammate changes the owner and returns focus', async () => {
  await renderOwner()
  await pressKey(getTrigger(), 'Enter')
  await act(async () => {
    getMenuItem('Sam')!.click()
  })
  await flushFocusReturn()
  expect(onChange).toHaveBeenCalledWith(SAM)
  expect(onAssigned).toHaveBeenCalledTimes(1)
})

test('closing without a pick leaves focus alone', async () => {
  await renderOwner()
  await pressKey(getTrigger(), 'Enter')
  expect(getMenuItem('Sam')).toBeTruthy()
  await pressKey(happyWindow.document, 'Escape')
  await flushFocusReturn()
  expect(getMenuItem('Sam')).toBeUndefined()
  expect(onChange).not.toHaveBeenCalled()
  expect(onAssigned).not.toHaveBeenCalled()
})
