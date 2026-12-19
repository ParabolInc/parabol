import {Window} from 'happy-dom'
import {act, useState} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import emptyPollDraft from '../../utils/polls/emptyPollDraft'
import type {PollDraftValues} from '../../utils/polls/getPollDraftError'
import useDiscussionComposerTab, {
  type PollDraftState,
  type TaskDraft
} from '../useDiscussionComposerTab'

const happyWindow = new Window({url: 'https://parabol.test/'})
let root: Root
let composerTab: ReturnType<typeof useDiscussionComposerTab>
const focusComment = jest.fn()

const ComposerHarness = ({
  isPollShown,
  discussionId
}: {
  isPollShown: boolean
  discussionId: string
}) => {
  const [taskDraft, setTaskDraft] = useState<TaskDraft | null>(null)
  const [pollDraft, setPollDraft] = useState<PollDraftState | null>(null)
  const openPollDraft = (values: PollDraftValues) => {
    setTaskDraft((draft) => draft && {...draft, isOpen: false})
    setPollDraft({discussionId, values, isOpen: true})
  }
  composerTab = useDiscussionComposerTab({
    discussionId,
    isPollShown,
    taskDraft,
    setTaskDraft,
    pollDraft,
    setPollDraft,
    openPollDraft,
    focusComment
  })
  return null
}

const render = async (isPollShown = true, discussionId = 'disc1') => {
  await act(async () =>
    root.render(<ComposerHarness isPollShown={isPollShown} discussionId={discussionId} />)
  )
}
const run = async (callback: () => void) => {
  await act(async () => callback())
}

beforeAll(() => {
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    window: happyWindow,
    document: happyWindow.document
  })
})

beforeEach(() => {
  focusComment.mockClear()
  root = createRoot(happyWindow.document.createElement('div') as unknown as HTMLElement)
})

afterEach(async () => {
  await act(async () => root.unmount())
})

test('opens the Poll tab with an empty draft', async () => {
  await render()
  await run(() => composerTab.changeTab('poll'))
  expect(composerTab.activeTab).toBe('poll')
  expect(composerTab.pollDraftValues).toEqual(emptyPollDraft)
})

test('keeps the poll draft across tab switches', async () => {
  await render()
  await run(() => composerTab.changeTab('poll'))
  const draft = {...emptyPollDraft, title: 'Ship it?', options: ['Yes', 'No']}
  await run(() => composerTab.changePollDraft(draft))
  await run(() => composerTab.changeTab('task'))
  expect(composerTab.activeTab).toBe('task')
  await run(() => composerTab.changeTab('comment'))
  expect(composerTab.activeTab).toBe('comment')
  await run(() => composerTab.changeTab('poll'))
  expect(composerTab.activeTab).toBe('poll')
  expect(composerTab.pollDraftValues).toEqual(draft)
})

test('clears the draft and goes back to Comment once the poll starts', async () => {
  await render()
  await run(() => composerTab.changeTab('poll'))
  await run(() => composerTab.changePollDraft({...emptyPollDraft, title: 'Ship it?'}))
  await run(() => composerTab.closePollDraft())
  expect(composerTab.activeTab).toBe('comment')
  expect(composerTab.pollDraftValues).toBeNull()
  expect(focusComment).toHaveBeenCalled()
})

test('stays on Comment when the Poll tab is not shown', async () => {
  await render(false)
  await run(() => composerTab.changeTab('poll'))
  expect(composerTab.activeTab).toBe('comment')
  expect(composerTab.pollDraftValues).toBeNull()
})

test('a poll that starts late leaves the draft of the next discussion alone', async () => {
  await render()
  await run(() => composerTab.changeTab('poll'))
  await run(() => composerTab.changePollDraft({...emptyPollDraft, title: 'Ship it?'}))
  const closeFirstDraft = composerTab.closePollDraft
  await render(true, 'disc2')
  await run(() => composerTab.changeTab('poll'))
  const nextDraft = {...emptyPollDraft, title: 'Lunch?', options: ['Tacos', 'Pizza']}
  await run(() => composerTab.changePollDraft(nextDraft))
  focusComment.mockClear()
  await run(() => closeFirstDraft())
  expect(composerTab.activeTab).toBe('poll')
  expect(composerTab.pollDraftValues).toEqual(nextDraft)
  expect(focusComment).not.toHaveBeenCalled()
})

test('a suggestion merges into the draft as it is when the answer arrives', async () => {
  await render()
  await run(() => composerTab.changeTab('poll'))
  const suggestPollDraft = composerTab.suggestPollDraft
  const typedDraft = {...emptyPollDraft, title: 'Ship it?', options: ['Now', '']}
  await run(() => composerTab.changePollDraft(typedDraft))
  await run(() => suggestPollDraft({title: 'Release this week?', options: ['now', 'Next week']}))
  expect(composerTab.pollDraftValues).toEqual({...typedDraft, options: ['Now', 'Next week']})
})

test('a suggestion that arrives late leaves the draft of the next discussion alone', async () => {
  await render()
  await run(() => composerTab.changeTab('poll'))
  const suggestFirstDraft = composerTab.suggestPollDraft
  await render(true, 'disc2')
  await run(() => composerTab.changeTab('poll'))
  await run(() => suggestFirstDraft({title: 'Ship it?', options: ['Yes', 'No']}))
  expect(composerTab.pollDraftValues).toEqual(emptyPollDraft)
})
