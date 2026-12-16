import '../../../../../tiptap/extensions/__tests__/installHappyDom'
import type {Editor} from '@tiptap/core'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {TaskCard_task$key} from '../../../../../__generated__/TaskCard_task.graphql'
import TaskCard from '../TaskCard'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'user1'})
}))
jest.mock('../../../../../components/TipTapEditor/TipTapEditor', () => ({TipTapEditor: () => null}))
jest.mock('../../../../../components/TaskWatermark', () => ({
  __esModule: true,
  default: () => null
}))
jest.mock('../../../../../components/EditingStatus/EditingStatus', () => ({
  __esModule: true,
  default: ({children}: {children: ReactNode}) => <>{children}</>
}))
jest.mock('../../TaskCardFooter/TaskFooter', () => ({__esModule: true, default: () => null}))
jest.mock('../TaskCardIntegration', () => ({__esModule: true, default: () => null}))

const doneArchivedTask = {
  id: 'task1',
  discussionId: null,
  editors: [],
  taskService: null,
  status: 'done',
  tags: ['archived'],
  userId: 'user1',
  isHighlighted: false
}
const filledReadOnlyEditor = {
  isEmpty: false,
  isEditable: false,
  commands: {focus: jest.fn()}
} as unknown as Editor

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderCard = (showStatusLabel?: boolean) =>
  act(async () =>
    root.render(
      <TaskCard
        area='userDash'
        isTaskFocused={false}
        isTaskHovered={false}
        editor={filledReadOnlyEditor}
        handleCardUpdate={jest.fn()}
        isAgenda={false}
        isDraggingOver={undefined}
        task={doneArchivedTask as unknown as TaskCard_task$key}
        useTaskChild={jest.fn()}
        addTaskChild={jest.fn()}
        removeTaskChild={jest.fn()}
        showStatusLabel={showStatusLabel}
      />
    )
  )

const indicatorRow = () => container.querySelector<HTMLElement>('[title^="Card status"]')!

test('TaskCard draws no word unless asked', async () => {
  await renderCard()
  expect(container.firstElementChild!.className).toBe(
    'relative w-full min-w-[256px] max-w-[300px] rounded bg-surface-card pt-4 transition-shadow duration-100 ease-in shadow-[var(--shadow-card)] outline-none'
  )
  expect(indicatorRow().className).toBe('flex')
  expect(indicatorRow().title).toBe('Card status: Done, set as #archived')
  expect(indicatorRow().querySelectorAll('div')).toHaveLength(2)
  expect(indicatorRow().querySelector('span')).toBeNull()
  expect(container.textContent).not.toContain('Done')
  await renderCard(true)
  expect(indicatorRow().querySelector('span')).not.toBeNull()
})

test('TaskCard writes the word beside the bar when asked', async () => {
  await renderCard(true)
  expect(indicatorRow().className.split(' ')).toEqual(['flex', 'items-center'])
  expect(indicatorRow().querySelectorAll('div')).toHaveLength(2)
  expect(indicatorRow().lastElementChild!.tagName).toBe('SPAN')
  expect(indicatorRow().lastElementChild!.textContent).toBe('Done · Archived')
})
