import '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {Editor} from '@tiptap/core'
import {act, type ComponentProps, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationReplyComposer_discussion$key} from '../../../../__generated__/NotificationReplyComposer_discussion.graphql'
import type {NotificationReplyComposer_viewer$key} from '../../../../__generated__/NotificationReplyComposer_viewer.graphql'
import type DiscussionThreadInput from '../../../../components/DiscussionThreadInput'
import type {ReplyTarget} from '../../../../components/DiscussionThreadInput'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationReplyComposer from '../NotificationReplyComposer'

let mockComposerProps: ComponentProps<typeof DiscussionThreadInput>

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../components/DiscussionThreadInput', () => ({
  __esModule: true,
  default: (props: ComponentProps<typeof DiscussionThreadInput>) => {
    mockComposerProps = props
    return <div data-composer='' />
  }
}))

const discussion = {
  thread: {
    edges: [
      {node: {id: 'comment1', threadSortOrder: 1, replies: []}},
      {
        node: {
          id: 'comment2',
          threadSortOrder: 4,
          replies: [{threadSortOrder: 2}, {threadSortOrder: 7}]
        }
      },
      {node: {id: 'task1', threadSortOrder: 9, replies: []}}
    ]
  }
} as unknown as NotificationReplyComposer_discussion$key
const viewer = {} as unknown as NotificationReplyComposer_viewer$key
const kaisMention: ReplyTarget = {
  id: 'comment2',
  threadParentId: null,
  createdByUser: {id: 'user2', preferredName: 'Kai Tanaka'}
}
const anasReply: ReplyTarget = {
  id: 'reply1',
  threadParentId: 'comment2',
  createdByUser: {id: 'user3', preferredName: 'Ana Lopez'}
}

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  try {
    act(() => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const renderComposer = (
  replyTarget: ReplyTarget | null,
  editorRef?: ComponentProps<typeof NotificationReplyComposer>['editorRef']
) =>
  act(() =>
    root.render(
      <NotificationReplyComposer
        discussion={discussion}
        viewer={viewer}
        replyTarget={replyTarget}
        editorRef={editorRef}
      />
    )
  )
const drawnComposer = () => container.querySelector('[data-composer]')

test('answers the comment it is handed without taking focus or scrolling', () => {
  renderComposer(kaisMention)
  const {getMaxSortOrder, ...composerProps} = mockComposerProps
  expect(composerProps).toEqual({
    allowedThreadables: ['comment'],
    replyTarget: kaisMention,
    autoFocus: false,
    shouldScrollIntoView: false,
    discussion,
    viewer
  })
  expect(mockComposerProps.replyTarget).toBe(kaisMention)
  const wrapper = container.firstElementChild!
  expect(container.childElementCount).toBe(1)
  expect(wrapper.className).toBe('mt-4')
  expect(drawnComposer()!.parentElement).toBe(wrapper)
})

test('sends a top-level comment when handed none', () => {
  renderComposer(null)
  expect(mockComposerProps.replyTarget).toBeNull()
})

test.each([
  ['a top-level comment', null, 9],
  ['a reply to a top-level comment', kaisMention, 7],
  ['a reply to a reply', anasReply, 7]
])("orders the reply after the thread's last one (%s)", (_caseName, replyTarget, maxSortOrder) => {
  renderComposer(replyTarget)
  expect(mockComposerProps.getMaxSortOrder()).toBe(maxSortOrder)
})

test('hands its editor to the caller', () => {
  const editorRef = createRef<Editor>()
  renderComposer(kaisMention, editorRef)
  expect(mockComposerProps.editorRef).toBe(editorRef)
})

test('starts a fresh reply when handed another comment', () => {
  renderComposer(kaisMention)
  const composerForKai = drawnComposer()
  renderComposer({...kaisMention})
  expect(drawnComposer()).toBe(composerForKai)
  renderComposer(anasReply)
  const composerForAna = drawnComposer()
  expect(composerForAna).not.toBe(composerForKai)
  renderComposer(null)
  expect(drawnComposer()).not.toBe(composerForAna)
})
