import {Window} from 'happy-dom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import usePollSuggestion from '../usePollSuggestion'

type CommitConfig = {
  variables: {discussionId: string}
  onCompleted: (response: {suggestPoll: {title: string; options: string[]}}) => void
  onError: (error: {message: string}) => void
}

const commits: CommitConfig[] = []
const emit = jest.fn()
jest.mock('../../mutations/useSuggestPollMutation', () => ({
  __esModule: true,
  default: () => [(config: CommitConfig) => commits.push(config), false]
}))
jest.mock('../useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit}})
}))

const happyWindow = new Window({url: 'https://parabol.test/'})
let root: Root
let pollSuggestion: ReturnType<typeof usePollSuggestion>
const onSuggest = jest.fn()

const Harness = ({discussionId}: {discussionId: string}) => {
  pollSuggestion = usePollSuggestion(discussionId, onSuggest)
  return null
}
const render = async (discussionId: string) => {
  await act(async () => root.render(<Harness discussionId={discussionId} />))
}
const run = async (callback: () => void) => {
  await act(async () => callback())
}
const suggestion = {title: 'Ship it?', options: ['Yes', 'No']}

beforeAll(() => {
  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    window: happyWindow,
    document: happyWindow.document
  })
})

beforeEach(() => {
  commits.length = 0
  onSuggest.mockClear()
  emit.mockClear()
  root = createRoot(happyWindow.document.createElement('div') as unknown as HTMLElement)
})

afterEach(async () => {
  await act(async () => root.unmount())
})

test('starts one request per discussion until the answer arrives', async () => {
  await render('disc1')
  await run(() => pollSuggestion[0]())
  await run(() => pollSuggestion[0]())
  expect(commits).toHaveLength(1)
  expect(pollSuggestion[1]).toBe(true)
  await run(() => commits[0]!.onCompleted({suggestPoll: suggestion}))
  expect(onSuggest).toHaveBeenCalledWith(suggestion)
  expect(pollSuggestion[1]).toBe(false)
  await run(() => pollSuggestion[0]())
  expect(commits).toHaveLength(2)
})

test('a pending request in one discussion leaves another discussion free', async () => {
  await render('disc1')
  await run(() => pollSuggestion[0]())
  await render('disc2')
  expect(pollSuggestion[1]).toBe(false)
  await run(() => pollSuggestion[0]())
  expect(commits.map(({variables}) => variables.discussionId)).toEqual(['disc1', 'disc2'])
  await render('disc1')
  expect(pollSuggestion[1]).toBe(true)
})

test('a refusal clears the pending state and shows the error', async () => {
  await render('disc1')
  await run(() => pollSuggestion[0]())
  await run(() => commits[0]!.onError({message: 'AI is turned off for this organization'}))
  expect(pollSuggestion[1]).toBe(false)
  expect(onSuggest).not.toHaveBeenCalled()
  expect(emit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({message: 'AI is turned off for this organization'})
  )
})
