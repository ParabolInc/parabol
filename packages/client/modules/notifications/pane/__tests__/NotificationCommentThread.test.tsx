import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ComponentProps, type ReactNode, useReducer} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {commitLocalUpdate, RelayEnvironmentProvider, useRelayEnvironment} from 'react-relay'
import type {Environment} from 'relay-runtime'
import type {NotificationCommentThread_discussion$key} from '../../../../__generated__/NotificationCommentThread_discussion.graphql'
import type {NotificationCommentThread_viewer$key} from '../../../../__generated__/NotificationCommentThread_viewer.graphql'
import createDiscussionEnvironment from '../../../../components/__tests__/createDiscussionEnvironment'
import renderInEnvironment from '../../../../mutations/__tests__/renderInEnvironment'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import getReplyAvailability from '../getReplyAvailability'
import NotificationCommentThread from '../NotificationCommentThread'
import NotificationReplyClosedNote from '../NotificationReplyClosedNote'
import spyOnMinuteTicks from './spyOnMinuteTicks'

type ThreadMention = ComponentProps<typeof NotificationCommentThread>['comment']
interface RowMarkerProps {
  threadable: {id: string}
  allowedThreadables: string[]
}
interface TombstoneMarkerProps {
  comment: unknown
  repliesList?: unknown
  allowedThreadables: string[]
}
interface TombstoneRender {
  comment: unknown
  isTopLevelRow: boolean
  allowedThreadables: string[]
}

let mockRowRenders: RowMarkerProps[]
let mockTombstoneRenders: TombstoneRender[]

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../components/ThreadedItem', () => ({
  __esModule: true,
  default: (props: RowMarkerProps) => {
    mockRowRenders.push(props)
    return <MockReplyableRow {...props} />
  }
}))
jest.mock('../../../../components/ThreadedCommentBase', () => ({
  __esModule: true,
  default: ({comment, repliesList, allowedThreadables}: TombstoneMarkerProps) => {
    mockTombstoneRenders.push({comment, isTopLevelRow: !!repliesList, allowedThreadables})
    return <article data-part='tombstone' />
  }
}))

const threadNodes = [
  {id: 'comment1'},
  {id: 'task1'},
  {id: 'comment2', replies: [{id: 'reply1'}]},
  {id: 'comment3'}
]
const discussion = {
  id: 'disc1',
  thread: {edges: threadNodes.map((node) => ({node}))}
} as unknown as NotificationCommentThread_discussion$key
const viewer = {} as unknown as NotificationCommentThread_viewer$key
const topLevelMention = {id: 'comment2', threadParentId: null, isActive: true} as ThreadMention
const replyMention = {id: 'reply1', threadParentId: 'comment2', isActive: true} as ThreadMention

let root: Root
let container: HTMLElement
let environment: Environment
let consoleError: jest.SpyInstance
let replyBoxRenderCount: number

const storedReplyingToId = (storeEnvironment: Environment) => {
  const replyingTo = storeEnvironment.getStore().getSource().get('disc1')?.replyingTo
  return typeof replyingTo === 'object' && replyingTo !== null && '__ref' in replyingTo
    ? replyingTo.__ref
    : null
}

const MockReplyableRow = ({threadable}: RowMarkerProps) => {
  const rowEnvironment = useRelayEnvironment()
  const [, redraw] = useReducer((drawCount: number) => drawCount + 1, 0)
  const replyToRow = () => {
    commitLocalUpdate(rowEnvironment, (store) => {
      const comment = store.get(threadable.id)
      if (comment) store.get('disc1')?.setLinkedRecord(comment, 'replyingTo')
    })
    redraw()
  }
  return (
    <>
      <article data-part={`row ${threadable.id}`}>
        <button type='button' onClick={replyToRow}>
          Reply
        </button>
      </article>
      {storedReplyingToId(rowEnvironment) === threadable.id && (
        <form data-part='row reply box'>
          <div data-editor tabIndex={0} ref={(editorElement) => editorElement?.focus()} />
        </form>
      )}
    </>
  )
}

const ReplyBox = () => {
  replyBoxRenderCount += 1
  return <form data-part='reply box' />
}

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockRowRenders = []
  mockTombstoneRenders = []
  replyBoxRenderCount = 0
  environment = createDiscussionEnvironment(
    {
      disc1: {__id: 'disc1', __typename: 'Discussion', id: 'disc1', replyingTo: null},
      ...Object.fromEntries(threadNodes.map(({id}) => [id, {__id: id, __typename: 'Comment', id}]))
    },
    true
  )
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

const threadElement = (
  comment: ThreadMention,
  {
    hasItemBefore = true,
    canReply = true,
    box = <ReplyBox />
  }: {hasItemBefore?: boolean; canReply?: boolean; box?: ReactNode} = {}
) => (
  <NotificationCommentThread
    discussion={discussion}
    viewer={viewer}
    comment={comment}
    hasItemBefore={hasItemBefore}
    canReply={canReply}
  >
    {box}
  </NotificationCommentThread>
)
const renderThread = (comment: ThreadMention, options: Parameters<typeof threadElement>[1] = {}) =>
  act(() =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        {threadElement(comment, options)}
      </RelayEnvironmentProvider>
    )
  )
const drawnParts = () => Array.from(container.children, (part) => part.getAttribute('data-part'))
const drawnRowIds = () => mockRowRenders.map(({threadable}) => threadable.id)

test("draws the item before the mention and the mention's row, in thread order", () => {
  renderThread(topLevelMention)
  expect(drawnParts().filter((part) => part?.startsWith('row'))).toEqual([
    'row task1',
    'row comment2'
  ])
  expect(mockTombstoneRenders).toEqual([])
})

test("draws only the mention's row when nothing before it is wanted", () => {
  renderThread(topLevelMention, {hasItemBefore: false})
  expect(drawnRowIds()).toEqual(['comment2'])
})

test('a reply draws its top-level row only', () => {
  renderThread(replyMention)
  expect(drawnRowIds()).toEqual(['comment2'])
})

test('puts the box after the rows', () => {
  renderThread(topLevelMention)
  expect(drawnParts()).toEqual(['row task1', 'row comment2', 'reply box'])
})

test.each([
  {canReply: true, allowedThreadables: ['comment']},
  {canReply: false, allowedThreadables: []}
])(
  "makes the rows' own reply boxes read-only when replies are closed (can reply: $canReply)",
  ({canReply, allowedThreadables}) => {
    renderThread(topLevelMention, {canReply})
    expect(mockRowRenders.map((row) => row.allowedThreadables)).toEqual([
      allowedThreadables,
      allowedThreadables
    ])
  }
)

test("ticks the rows' times every minute", () => {
  const minuteTickSpy = spyOnMinuteTicks()
  try {
    renderThread(replyMention)
    expect(minuteTickSpy.minuteTicks()).toHaveLength(1)
    act(() => minuteTickSpy.runMinuteTicks())
    expect(drawnRowIds()).toEqual(['comment2', 'comment2'])
    expect(replyBoxRenderCount).toBe(1)
  } finally {
    minuteTickSpy.mockRestore()
  }
})

const renderDeletedMention = (deletedMention: ThreadMention) => {
  const availability = getReplyAvailability({
    meetingType: 'retrospective',
    endedAt: null,
    isViewerInMeeting: true,
    isCommentActive: deletedMention.isActive,
    isAnswerShared: true
  })
  renderThread(deletedMention, {
    canReply: availability === 'open',
    box:
      availability === 'open' ? (
        <ReplyBox />
      ) : (
        <NotificationReplyClosedNote availability={availability} meetingName='Sprint 42 Retro' />
      )
  })
}

test("draws a deleted mention that still has replies as the thread's own row, with no reply box", () => {
  renderDeletedMention({id: 'comment2', threadParentId: null, isActive: false} as ThreadMention)
  expect(drawnParts()).toEqual(['row task1', 'row comment2'])
  expect(
    mockRowRenders.map(({threadable, allowedThreadables}) => ({threadable, allowedThreadables}))
  ).toEqual([
    {threadable: {id: 'task1'}, allowedThreadables: []},
    {threadable: {id: 'comment2', replies: [{id: 'reply1'}]}, allowedThreadables: []}
  ])
  expect(mockTombstoneRenders).toEqual([])
})

test.each([
  ['a top-level comment', {id: 'comment9', threadParentId: null, isActive: false}],
  ['a reply', {id: 'reply9', threadParentId: 'comment2', isActive: false}]
])(
  "draws the deleted mention's own tombstone, with no reply box, when the thread lacks it (%s)",
  (_caseName, deletedComment) => {
    const deletedMention = deletedComment as ThreadMention
    renderDeletedMention(deletedMention)
    expect(mockRowRenders).toEqual([])
    expect(drawnParts()).toEqual(['tombstone'])
    expect(mockTombstoneRenders).toEqual([
      {comment: deletedMention, isTopLevelRow: true, allowedThreadables: []}
    ])
    expect(mockTombstoneRenders[0]!.comment).toBe(deletedMention)
  }
)

const rowReplyBox = () => document.querySelector('[data-part="row reply box"]')
const openRowReply = (rowId: string) =>
  act(async () => document.querySelector<HTMLElement>(`[data-part="row ${rowId}"] button`)!.click())

test("shows every row's reply box closed when the thread is shown again after a Reply was opened", async () => {
  const unmountThread = await renderInEnvironment(environment, threadElement(topLevelMention))
  await openRowReply('comment2')
  expect(rowReplyBox()).not.toBeNull()
  expect(document.activeElement?.hasAttribute('data-editor')).toBe(true)
  await unmountThread()
  const unmountShownAgain = await renderInEnvironment(environment, threadElement(topLevelMention))
  try {
    expect(rowReplyBox()).toBeNull()
    expect(document.activeElement?.hasAttribute('data-editor')).toBe(false)
    expect(storedReplyingToId(environment)).toBeNull()
  } finally {
    await unmountShownAgain()
  }
})

test("keeps a row's reply box open while the thread stays on screen through its minute refreshes", async () => {
  const minuteTickSpy = spyOnMinuteTicks()
  const unmountThread = await renderInEnvironment(environment, threadElement(topLevelMention))
  try {
    await openRowReply('comment2')
    await act(async () => minuteTickSpy.runMinuteTicks())
    expect(rowReplyBox()).not.toBeNull()
    expect(storedReplyingToId(environment)).toBe('comment2')
  } finally {
    await unmountThread()
    minuteTickSpy.mockRestore()
  }
})
