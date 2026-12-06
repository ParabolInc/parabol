import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ComponentProps} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationCommentThread_discussion$key} from '../../../../__generated__/NotificationCommentThread_discussion.graphql'
import type {NotificationCommentThread_viewer$key} from '../../../../__generated__/NotificationCommentThread_viewer.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {MIN} from '../../../../utils/date/relativeDate'
import NotificationCommentThread from '../NotificationCommentThread'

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
    return <article data-part={`row ${props.threadable.id}`} />
  }
}))
jest.mock('../../../../components/ThreadedCommentBase', () => ({
  __esModule: true,
  default: ({comment, repliesList, allowedThreadables}: TombstoneMarkerProps) => {
    mockTombstoneRenders.push({comment, isTopLevelRow: !!repliesList, allowedThreadables})
    return <article data-part='tombstone' />
  }
}))

const discussion = {
  thread: {edges: ['comment1', 'task1', 'comment2', 'comment3'].map((id) => ({node: {id}}))}
} as unknown as NotificationCommentThread_discussion$key
const viewer = {} as unknown as NotificationCommentThread_viewer$key
const topLevelMention = {id: 'comment2', threadParentId: null, isActive: true} as ThreadMention
const replyMention = {id: 'reply1', threadParentId: 'comment2', isActive: true} as ThreadMention

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance
let replyBoxRenderCount: number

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

const renderThread = (comment: ThreadMention, {hasItemBefore = true, canReply = true} = {}) =>
  act(() =>
    root.render(
      <NotificationCommentThread
        discussion={discussion}
        viewer={viewer}
        comment={comment}
        hasItemBefore={hasItemBefore}
        canReply={canReply}
      >
        <ReplyBox />
      </NotificationCommentThread>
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
  const setIntervalSpy = jest.spyOn(window, 'setInterval')
  try {
    renderThread(replyMention)
    const minuteTicks = setIntervalSpy.mock.calls
      .filter(([, delay]) => delay === MIN)
      .map(([tick]) => tick)
    expect(minuteTicks).toHaveLength(1)
    act(() => {
      for (const tick of minuteTicks) if (typeof tick === 'function') tick()
    })
    expect(drawnRowIds()).toEqual(['comment2', 'comment2'])
    expect(replyBoxRenderCount).toBe(1)
  } finally {
    setIntervalSpy.mockRestore()
  }
})

test.each([
  ['still in the thread', {id: 'comment2', threadParentId: null, isActive: false}],
  ['gone from the thread', {id: 'reply9', threadParentId: 'comment2', isActive: false}]
])("draws only the comment's tombstone once it's deleted (%s)", (_caseName, deletedComment) => {
  const deletedMention = deletedComment as ThreadMention
  renderThread(deletedMention, {canReply: false})
  expect(mockRowRenders).toEqual([])
  expect(drawnParts()).toEqual(['tombstone', 'reply box'])
  expect(mockTombstoneRenders).toEqual([
    {comment: deletedMention, isTopLevelRow: true, allowedThreadables: []}
  ])
  expect(mockTombstoneRenders[0]!.comment).toBe(deletedMention)
})
