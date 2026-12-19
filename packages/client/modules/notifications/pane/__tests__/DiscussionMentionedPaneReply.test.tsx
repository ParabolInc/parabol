import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {act} from 'react'
import {RelayEnvironmentProvider} from 'react-relay'
import type {Environment, GraphQLResponse, Variables} from 'relay-runtime'
import type {DiscussionMentionedPane_notification$key} from '../../../../__generated__/DiscussionMentionedPane_notification.graphql'
import type {DiscussionMentionedPane_viewer$key} from '../../../../__generated__/DiscussionMentionedPane_viewer.graphql'
import addedCommentPayload from '../../../../mutations/__tests__/addedCommentPayload'
import createHandAnsweredEnvironment from '../../../../mutations/__tests__/createHandAnsweredEnvironment'
import {SORT_STEP} from '../../../../utils/constants'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import DiscussionMentionedPane from '../DiscussionMentionedPane'
// the pane loads its reply box lazily; loading it with the file keeps that cost out of the first test's timeout
import '../NotificationReplyComposer'
import setUpPaneInRouter from './setUpPaneInRouter'

interface RowRender {
  id: string
  allowedThreadables: string[]
}

const typedReply = {
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text: 'On it'}]}]
}
const mockEmit = jest.fn()
const mockEditorFocus = jest.fn()
const mockEditor = {
  isEmpty: false,
  getJSON: () => typedReply,
  commands: {
    clearOnSubmit: () => {},
    focus: (position: string) => {
      mockEditorFocus(position)
      document.querySelector<HTMLElement>('[data-editor]')?.focus()
    }
  }
}
let mockAtmosphere: Environment
let mockEditorOptions: {onEnter: () => void}
let mockRowRenders: RowRender[]
let mockTombstoneRenders: RowRender[]
let mockTombstoneComment: unknown

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../../__generated__/useAddCommentMutation.graphql').default
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))
jest.mock('../../content/NotificationContentPicker', () =>
  jest
    .requireActual('./setUpPaneInRouter')
    .contentPickerRendering('../../content/DiscussionMentionedContent')
)
jest.mock('../../../../utils/meetings/fromStageIdToUrl', () => ({
  __esModule: true,
  default: () => '/meet/meeting1/discuss/1'
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../../components/MeetingCard', () => ({
  __esModule: true,
  default: () => <div data-part='meeting card' />
}))
jest.mock('../../../../components/ThreadedItem', () => ({
  __esModule: true,
  default: (props: {threadable: {id: string}; allowedThreadables: string[]}) => {
    mockRowRenders.push({id: props.threadable.id, allowedThreadables: props.allowedThreadables})
    return <article data-part='row' />
  }
}))
jest.mock('../../../../components/ThreadedCommentBase', () => ({
  __esModule: true,
  default: (props: {comment: {id: string}; allowedThreadables: string[]}) => {
    mockTombstoneComment = props.comment
    mockTombstoneRenders.push({id: props.comment.id, allowedThreadables: props.allowedThreadables})
    return <article data-part='tombstone' />
  }
}))
jest.mock('../../../../hooks/useTipTapCommentEditor', () => ({
  useTipTapCommentEditor: (_content: string, options: {onEnter: () => void}) => {
    mockEditorOptions = options
    return {editor: mockEditor}
  }
}))
jest.mock('../../../../hooks/useTipTapTypingStatus', () => ({useTipTapTypingStatus: () => {}}))
jest.mock('../../../../components/TipTapEditor/TipTapEditor', () => ({
  TipTapEditor: () => <div data-editor tabIndex={0} />
}))

const frozenNow = new Date('2026-12-06T10:00:00').getTime()
const {container, renderPaneInRouter, sectionLabels, sectionNote} = setUpPaneInRouter(frozenNow)

let consoleError: jest.SpyInstance
let sentVariables: Variables[]
let answerAddComment: (response: GraphQLResponse) => void
let refuseAddComment: (error: Error) => void

beforeEach(() => {
  mockEmit.mockReset()
  mockEditorFocus.mockReset()
  mockRowRenders = []
  mockTombstoneRenders = []
  mockTombstoneComment = undefined
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  const handAnswered = createHandAnsweredEnvironment({
    'client:root': {__id: 'client:root', __typename: '__Root', viewer: {__ref: 'user1'}},
    user1: {__id: 'user1', __typename: 'User', id: 'user1'},
    meeting1: {__id: 'meeting1', __typename: 'RetrospectiveMeeting', id: 'meeting1'},
    disc1: {__id: 'disc1', __typename: 'Discussion', id: 'disc1'},
    comment2: {
      __id: 'comment2',
      __typename: 'Comment',
      id: 'comment2',
      threadSortOrder: 1,
      replies: {__refs: ['reply1']}
    },
    reply1: {__id: 'reply1', __typename: 'Comment', id: 'reply1', threadSortOrder: 1}
  })
  ;({sentVariables, answer: answerAddComment, refuse: refuseAddComment} = handAnswered)
  mockAtmosphere = Object.assign(handAnswered.environment, {
    viewerId: 'user1',
    eventEmitter: {emit: mockEmit}
  })
})

afterEach(() => {
  try {
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const mentionComment = {
  id: 'comment2',
  threadParentId: null,
  isActive: true,
  createdByUser: {id: 'user2', preferredName: 'Kai Tanaka'}
}
const threadNodes = [
  {id: 'comment1', threadSortOrder: 0, replies: []},
  {id: 'comment2', threadSortOrder: 1, replies: [{id: 'reply1', threadSortOrder: 1}]}
]
const discussion = {
  id: 'disc1',
  meetingId: 'meeting1',
  isAnonymousComment: false,
  editingTaskId: null,
  team: {id: 'team1'},
  replyingTo: null,
  stage: {__typename: 'RetroDiscussStage', id: 'stage1', reflectionGroup: {title: 'Flaky CI'}},
  thread: {edges: threadNodes.map((node) => ({node}))}
}
const viewer = {
  id: 'user1',
  picture: 'jo.png',
  preferredName: 'Jo'
} as unknown as DiscussionMentionedPane_viewer$key

const renderPane = (comment: object = mentionComment) =>
  renderPaneInRouter(
    <RelayEnvironmentProvider environment={mockAtmosphere}>
      <TooltipProvider>
        <DiscussionMentionedPane
          notification={
            {
              id: 'notification1',
              createdAt: '2026-12-06T09:00:00',
              author: {preferredName: 'Kai Tanaka', picture: 'kai.png'},
              comment,
              meeting: {
                id: 'meeting1',
                name: 'Sprint 42 Retro',
                meetingType: 'retrospective',
                endedAt: null,
                viewerMeetingMember: {id: 'member1'},
                team: {name: 'C Team'}
              },
              discussion
            } as unknown as DiscussionMentionedPane_notification$key
          }
          viewer={viewer}
        />
      </TooltipProvider>
    </RelayEnvironmentProvider>
  )

const editorElement = () => container.querySelector<HTMLElement>('[data-editor]')
const sendButton = () => container.querySelector<HTMLButtonElement>('[aria-label="Send comment"]')
const storedReplyIds = () =>
  (mockAtmosphere.getStore().getSource().get('comment2')?.replies as {__refs: string[]}).__refs
const pressEnter = () =>
  act(async () => {
    mockEditorOptions.onEnter()
  })
const refusal = () =>
  new GraphQLServerError([
    {
      name: 'GraphQLError',
      message: 'Viewer is not meeting member',
      extensions: {code: 'FORBIDDEN'}
    }
  ])
const sentReply = {
  ...addedCommentPayload.addComment.comment,
  id: 'reply2',
  threadParentId: 'comment2',
  threadSortOrder: 1 + SORT_STEP
}

test.each([
  [
    'still in the thread with its replies',
    {...mentionComment, isActive: false, createdByUser: null},
    ['comment1', 'comment2'],
    []
  ],
  [
    'gone from the thread',
    {id: 'reply9', threadParentId: 'comment2', isActive: false, createdByUser: null},
    [],
    ['reply9']
  ]
])(
  'offers no reply box under a deleted comment (%s)',
  async (_where, deletedComment, rowIds, tombstoneIds) => {
    await renderPane(deletedComment)
    expect(sectionLabels()).toEqual(['Topic · Flaky CI', 'Meeting'])
    expect(mockRowRenders.map(({id}) => id)).toEqual(rowIds)
    expect(mockTombstoneRenders.map(({id}) => id)).toEqual(tombstoneIds)
    if (tombstoneIds.length) expect(mockTombstoneComment).toBe(deletedComment)
    const drawnRows = [...mockRowRenders, ...mockTombstoneRenders]
    expect(drawnRows.every(({allowedThreadables}) => allowedThreadables.length === 0)).toBe(true)
    expect(sendButton()).toBeNull()
    expect(editorElement()).toBeNull()
    expect(sectionNote()).toBeNull()
  }
)

test('keeps focus in the reply box after a reply sent with Enter, with no snack', async () => {
  await renderPane()
  const editor = editorElement()!
  act(() => editor.focus())
  await pressEnter()
  expect(sentVariables).toEqual([
    {
      comment: {
        content: JSON.stringify(typedReply),
        isAnonymous: false,
        discussionId: 'disc1',
        threadParentId: 'comment2',
        threadSortOrder: 1 + SORT_STEP
      }
    }
  ])
  expect(storedReplyIds()).toEqual(['reply1', expect.stringMatching(/-tmp$/)])
  expect(document.activeElement).toBe(editor)
  await act(async () =>
    answerAddComment({data: {addComment: {...addedCommentPayload.addComment, comment: sentReply}}})
  )
  expect(storedReplyIds()).toEqual(['reply1', 'reply2'])
  expect(document.activeElement).toBe(editor)
  expect(mockEmit).not.toHaveBeenCalled()
})

test('puts focus back in the reply box after a send from the Send button', async () => {
  await renderPane()
  const editor = editorElement()!
  act(() => sendButton()!.focus())
  await act(async () => sendButton()!.click())
  expect(sentVariables).toHaveLength(1)
  expect(mockEditorFocus).toHaveBeenCalledWith('end')
  expect(document.activeElement).toBe(editor)
  expect(editor.isConnected).toBe(true)
})

test('takes back a refused reply with one snack, keeping focus in the reply box', async () => {
  await renderPane()
  const editor = editorElement()!
  act(() => editor.focus())
  await pressEnter()
  await act(async () => refuseAddComment(refusal()))
  expect(storedReplyIds()).toEqual(['reply1'])
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'mutationError:Viewer is not meeting member',
    message: 'Viewer is not meeting member',
    autoDismiss: 5
  })
  expect(editor.isConnected).toBe(true)
  expect(document.activeElement).toBe(editor)
})
