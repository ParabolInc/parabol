import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'

let mockThreadRowLoadCount = 0
let mockComposerLoadCount = 0
let mockTaskEditorLoadCount = 0
let mockTipTapEditorLoadCount = 0
let mockResponseCardLoadCount = 0

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../../components/ThreadedItem', () => {
  mockThreadRowLoadCount += 1
  return {__esModule: true, default: () => null}
})
jest.mock('../../../../components/DiscussionThreadInput', () => {
  mockComposerLoadCount += 1
  return {__esModule: true, default: () => null}
})
jest.mock('../../../../components/TipTapEditor/TipTapEditor', () => {
  mockTipTapEditorLoadCount += 1
  return {TipTapEditor: () => null}
})
jest.mock('../../../../components/TeamPrompt/structured/TeamPromptSharedResponseCard', () => {
  mockResponseCardLoadCount += 1
  return {__esModule: true, default: () => null}
})
jest.mock('../../../../hooks/useTipTapTaskEditor', () => {
  mockTaskEditorLoadCount += 1
  return {useTipTapTaskEditor: () => ({editor: null})}
})

beforeAll(() => {
  Object.assign(globalThis, {__APP_VERSION__: '0.0.0'})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const loadCounts = () => ({
  threadRow: mockThreadRowLoadCount,
  composer: mockComposerLoadCount,
  taskEditor: mockTaskEditorLoadCount,
  tipTapEditor: mockTipTapEditorLoadCount,
  responseCard: mockResponseCardLoadCount
})

test('loading the pane picker and the mention and reply panes loads no thread, composer, task editor or standup card code until one shows', async () => {
  await import('../NotificationDetailPicker')
  await import('../DiscussionMentionedPane')
  await import('../ResponseMentionedPane')
  await import('../ResponseRepliedPane')
  expect(loadCounts()).toEqual({
    threadRow: 0,
    composer: 0,
    taskEditor: 0,
    tipTapEditor: 0,
    responseCard: 0
  })
  await import('../NotificationCommentThread')
  expect(loadCounts()).toEqual({
    threadRow: 1,
    composer: 1,
    taskEditor: 1,
    tipTapEditor: 1,
    responseCard: 0
  })
  await import('../NotificationReplyComposer')
  expect(loadCounts()).toEqual({
    threadRow: 1,
    composer: 1,
    taskEditor: 1,
    tipTapEditor: 1,
    responseCard: 0
  })
  await import('../NotificationResponseCard')
  expect(loadCounts()).toEqual({
    threadRow: 1,
    composer: 1,
    taskEditor: 1,
    tipTapEditor: 1,
    responseCard: 1
  })
})
