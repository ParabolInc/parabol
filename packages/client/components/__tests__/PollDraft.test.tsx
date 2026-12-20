import '../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import PollDraft from '../Poll/PollDraft'

const mockCreatePoll = jest.fn()
const mockDeletePoll = jest.fn()

jest.mock('../../mutations/useCreatePollMutation', () => ({
  __esModule: true,
  default: () => [mockCreatePoll, false]
}))
jest.mock('../../mutations/useDeletePollMutation', () => ({
  __esModule: true,
  default: () => [mockDeletePoll, false]
}))

const draft = {
  title: 'Ship it today?',
  options: ['Yes', 'No'],
  allowMultiple: false,
  isAnonymous: false,
  hideResults: false
}
const onClose = jest.fn()
let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  jest.clearAllMocks()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderDraft = (editedPollId?: string) =>
  act(async () =>
    root.render(
      <TooltipProvider>
        <PollDraft
          discussionId='disc1'
          draft={draft}
          onChange={() => {}}
          editedPollId={editedPollId}
          onClose={onClose}
          suggestSlot={null}
          canSuggest={false}
          getMaxSortOrder={() => 3}
        />
      </TooltipProvider>
    )
  )
const findButton = (label: string) =>
  [...container.querySelectorAll('button')].find(({textContent}) => textContent === label)
const clickButton = (label: string) => act(async () => findButton(label)!.click())

test('an edited poll is deleted only after its replacement starts', async () => {
  await renderDraft('poll1')
  await clickButton('Start poll')
  expect(mockCreatePoll).toHaveBeenCalledTimes(1)
  expect(mockDeletePoll).not.toHaveBeenCalled()
  await act(async () => mockCreatePoll.mock.calls[0][0].onCompleted())
  expect(mockDeletePoll).toHaveBeenCalledWith({variables: {pollId: 'poll1'}})
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('canceling an edit leaves the posted poll alone', async () => {
  await renderDraft('poll1')
  await clickButton('Cancel edit')
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(mockCreatePoll).not.toHaveBeenCalled()
  expect(mockDeletePoll).not.toHaveBeenCalled()
})

test('a new poll replaces nothing', async () => {
  await renderDraft()
  expect(findButton('Cancel edit')).toBeUndefined()
  await clickButton('Start poll')
  await act(async () => mockCreatePoll.mock.calls[0][0].onCompleted())
  expect(mockDeletePoll).not.toHaveBeenCalled()
  expect(onClose).toHaveBeenCalledTimes(1)
})
