import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {TaskCreatedInNote_task$key} from '../../../../__generated__/TaskCreatedInNote_task.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import TaskCreatedInNote from '../TaskCreatedInNote'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

const retroWithTopic = {
  meeting: {id: 'meeting1', name: 'Sprint 41 Retro'},
  discussion: {stage: {reflectionGroup: {id: 'group1', title: 'Flaky CI pipeline'}}}
}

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

const renderNote = (createdInTask: object) => {
  act(() =>
    root.render(<TaskCreatedInNote task={createdInTask as unknown as TaskCreatedInNote_task$key} />)
  )
}

test('names the meeting and the topic', () => {
  renderNote(retroWithTopic)
  expect(container.textContent).toBe(
    'Created in Sprint 41 Retro from the topic “Flaky CI pipeline”.'
  )
  expect(container.querySelector('b')!.textContent).toBe('Sprint 41 Retro')
  expect(container.querySelector('p')!.className).toContain('mt-6')
  expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull()
})

test.each([
  ['a check-in with no discussion', {discussion: null}],
  ['a check-in agenda item', {discussion: {stage: {}}}]
])('names only the meeting when there is no retro topic (%s)', (_caseName, checkInParts) => {
  renderNote({meeting: {id: 'meeting2', name: 'Weekly Check-in'}, ...checkInParts})
  expect(container.textContent).toBe('Created in Weekly Check-in.')
  expect(container.querySelector('b')!.textContent).toBe('Weekly Check-in')
})

test.each([
  ['null', null],
  ['empty', '']
])('names only the meeting when the topic has no title (%s)', (_caseName, topicTitle) => {
  renderNote({
    ...retroWithTopic,
    discussion: {stage: {reflectionGroup: {id: 'group1', title: topicTitle}}}
  })
  expect(container.textContent).toBe('Created in Sprint 41 Retro.')
})

test("leaves out Created in when the meeting can't be read", () => {
  renderNote({...retroWithTopic, meeting: null})
  expect(container.innerHTML).toBe('')
})
