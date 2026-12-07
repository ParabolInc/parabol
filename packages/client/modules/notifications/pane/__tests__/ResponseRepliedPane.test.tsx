import '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {ReactNode} from 'react'
import type {ResponseRepliedPane_notification$key} from '../../../../__generated__/ResponseRepliedPane_notification.graphql'
import type {ResponseRepliedPane_viewer$key} from '../../../../__generated__/ResponseRepliedPane_viewer.graphql'
import ResponseRepliedPane from '../ResponseRepliedPane'
import setUpPaneInRouter from './setUpPaneInRouter'

interface CardMarkerProps {
  stage: unknown
  isShared: boolean
  prompts: unknown
  label: string
  title?: string
  editorRef: unknown
  discussionHref: string
}
interface ThreadMarkerProps {
  discussion: unknown
  viewer: unknown
  comment: {id: string}
  hasItemBefore: boolean
  canReply: boolean
  children?: ReactNode
}
interface ComposerMarkerProps {
  discussion: unknown
  viewer: unknown
  replyTarget: {id: string; createdByUser: unknown} | null
  editorRef: unknown
}

let mockCardProps: CardMarkerProps | null
let mockThreadProps: ThreadMarkerProps | null
let mockComposerProps: ComposerMarkerProps | null

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({viewerId: 'user1'})
}))
jest.mock('../../content/NotificationContentPicker', () =>
  jest
    .requireActual('./setUpPaneInRouter')
    .contentPickerRendering('../../content/ResponseRepliedContent')
)
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../NotificationResponseCard', () => ({
  __esModule: true,
  default: (props: CardMarkerProps) => {
    mockCardProps = props
    if (!props.stage || !props.isShared) return <p data-part='unshared' />
    return (
      <section>
        <h3>{props.label}</h3>
        <article data-part='response card' />
      </section>
    )
  }
}))
jest.mock('../NotificationCommentThread', () => ({
  __esModule: true,
  default: (props: ThreadMarkerProps) => {
    mockThreadProps = props
    return <div data-part='thread'>{props.children}</div>
  }
}))
jest.mock('../NotificationReplyComposer', () => ({
  __esModule: true,
  default: (props: ComposerMarkerProps) => {
    mockComposerProps = props
    return <div data-part='reply box' />
  }
}))

const frozenNow = new Date('2026-12-06T10:00:00').getTime()
const {container, renderPaneInRouter, sectionLabels, headerMeta, noteLine} =
  setUpPaneInRouter(frozenNow)

let consoleError: jest.SpyInstance

beforeEach(() => {
  mockCardProps = null
  mockThreadProps = null
  mockComposerProps = null
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  try {
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const sharedTimes = {sharedAt: '2026-12-06T08:00:00', updatedAt: '2026-12-06T08:00:00'}
const ana = {id: 'user2', preferredName: 'Ana Lopez'}
const replyComment = {id: 'comment9', threadParentId: null, isActive: true, createdByUser: ana}
const viewerStage = {
  id: 'stage-viewer',
  teamMember: {userId: 'user1'},
  responses: [{id: 'response1', ...sharedTimes}],
  discussion: {id: 'discussion-viewer'}
}
const anaStage = {
  id: 'stage-ana',
  teamMember: {userId: 'user2'},
  responses: [{id: 'response2', ...sharedTimes}],
  discussion: {id: 'discussion-ana'}
}
const prompts = [
  {id: 'prompt1', question: 'What are you working on?', groupColor: '#5CA0E5'},
  {id: 'prompt2', question: 'Anything blocking you?', groupColor: '#DE5E8F'}
]
const runningStandup = {
  id: 'meeting1',
  name: 'Daily Standup',
  meetingType: 'teamPrompt',
  endedAt: null,
  viewerMeetingMember: {id: 'member1'},
  team: {name: 'C Team'},
  prompts,
  phases: [{stages: [anaStage, viewerStage]}]
}
const viewer = {id: 'user1'} as unknown as ResponseRepliedPane_viewer$key

const renderPane = ({
  author = {preferredName: 'Ana Lopez', picture: 'ana.png'} as object | null,
  comment = replyComment as object,
  meeting = runningStandup as object
} = {}) =>
  renderPaneInRouter(
    <ResponseRepliedPane
      notification={
        {
          id: 'notification1',
          createdAt: '2026-12-06T07:00:00',
          author,
          comment,
          response: {id: 'response1'},
          meeting
        } as unknown as ResponseRepliedPane_notification$key
      }
      viewer={viewer}
    />
  )

const cardProps = () => mockCardProps!
const threadProps = () => mockThreadProps!
const replyBox = () => container.querySelector('[data-part="reply box"]')
const thread = () => container.querySelector('[data-part="thread"]')
const links = () => Array.from(container.querySelectorAll('a'))
const withStages = (stages: object[]) => ({...runningStandup, phases: [{stages}]})

test('shows your shared answers, their reply and a box that starts with their name', async () => {
  await renderPane()
  expect(sectionLabels()).toEqual(['Your response', 'Reply'])
  expect(cardProps().stage).toBe(viewerStage)
  expect(cardProps().isShared).toBe(true)
  expect(cardProps().prompts).toBe(prompts)
  expect(cardProps().title).toBe('You')
  expect(cardProps().label).toBe('Your response')
  expect(cardProps().discussionHref).toBe('/meet/meeting1/responses?responseId=response1')
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez replied to your response in Daily Standup'
  )
  expect(headerMeta()).toBe('C Team · 3 hours ago')
  const seeDiscussionLinks = links().filter(({textContent}) => textContent === 'See the discussion')
  expect(seeDiscussionLinks).toHaveLength(1)
  expect(seeDiscussionLinks[0]!.getAttribute('href')).toBe(
    '/meet/meeting1/responses?responseId=response1'
  )
  expect(threadProps().comment.id).toBe('comment9')
  expect(threadProps().hasItemBefore).toBe(false)
  expect(threadProps().canReply).toBe(true)
  expect(threadProps().discussion).toBe(viewerStage.discussion)
  expect(threadProps().viewer).toBe(viewer)
  expect(thread()!.contains(replyBox())).toBe(true)
  expect(mockComposerProps!.replyTarget).toMatchObject({id: 'comment9', createdByUser: ana})
  expect(mockComposerProps!.discussion).toBe(viewerStage.discussion)
  expect(mockComposerProps!.viewer).toBe(viewer)
  expect(noteLine()).toBeNull()
})

test('hands the card and the box one editor ref, so Reply reaches the box', async () => {
  await renderPane()
  expect(mockComposerProps!.editorRef).toBeDefined()
  expect(cardProps().editorRef).toBe(mockComposerProps!.editorRef)
})

test('an anonymous reply stays anonymous', async () => {
  await renderPane({author: null, comment: {...replyComment, createdByUser: null}})
  expect(container.querySelector('h2')!.textContent).toBe(
    'Anonymous replied to your response in Daily Standup'
  )
  expect(container.textContent).not.toContain('Ana')
  expect(mockComposerProps!.replyTarget!.createdByUser).toBeNull()
})

test('offers no reply box under a deleted reply', async () => {
  const deletedReply = {...replyComment, isActive: false, createdByUser: null}
  await renderPane({comment: deletedReply})
  expect(replyBox()).toBeNull()
  expect(mockComposerProps).toBeNull()
  expect(noteLine()).toBeNull()
  expect(threadProps().comment).toBe(deletedReply)
  expect(threadProps().canReply).toBe(false)
  expect(sectionLabels()).toEqual(['Your response', 'Reply'])
})

test('says your answer is no longer shared and keeps their reply without a reply box', async () => {
  const unsharedStage = {
    ...viewerStage,
    responses: [{id: 'response1', sharedAt: null, updatedAt: '2026-12-06T08:00:00'}]
  }
  await renderPane({meeting: withStages([anaStage, unsharedStage])})
  expect(cardProps().stage).toBe(unsharedStage)
  expect(cardProps().isShared).toBe(false)
  expect(sectionLabels()).toEqual(['Reply'])
  expect(thread()).not.toBeNull()
  expect(threadProps().comment.id).toBe('comment9')
  expect(threadProps().discussion).toBe(unsharedStage.discussion)
  expect(threadProps().canReply).toBe(false)
  expect(replyBox()).toBeNull()
  expect(mockComposerProps).toBeNull()
  expect(noteLine()).toBeNull()
})

test('keeps the reply box while any of your answers is still shared', async () => {
  const oneStillShared = {
    ...viewerStage,
    responses: [
      {id: 'response1', sharedAt: null, updatedAt: '2026-12-06T08:00:00'},
      {id: 'response3', ...sharedTimes}
    ]
  }
  await renderPane({meeting: withStages([anaStage, oneStillShared])})
  expect(cardProps().isShared).toBe(true)
  expect(replyBox()).not.toBeNull()
  expect(threadProps().canReply).toBe(true)
})

test('draws no reply thread when you have no stage', async () => {
  await renderPane({meeting: withStages([anaStage])})
  expect(cardProps().stage).toBeNull()
  expect(cardProps().isShared).toBe(false)
  expect(thread()).toBeNull()
  expect(replyBox()).toBeNull()
  expect(noteLine()).toBeNull()
})

test('offers no reply box to someone not in the stand-up', async () => {
  await renderPane({meeting: {...runningStandup, viewerMeetingMember: null}})
  expect(replyBox()).toBeNull()
  expect(mockComposerProps).toBeNull()
  expect(noteLine()!.textContent).toBe('Reply once you’ve joined Daily Standup.')
  expect(thread()!.contains(noteLine())).toBe(true)
  expect(threadProps().canReply).toBe(false)
})

test('keeps the reply box after the stand-up ends', async () => {
  await renderPane({meeting: {...runningStandup, endedAt: '2026-12-06T09:30:00'}})
  expect(replyBox()).not.toBeNull()
  expect(noteLine()).toBeNull()
  expect(threadProps().canReply).toBe(true)
})
