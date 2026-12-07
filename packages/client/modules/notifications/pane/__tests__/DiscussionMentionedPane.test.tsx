import '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {ReactNode} from 'react'
import type {DiscussionMentionedPane_notification$key} from '../../../../__generated__/DiscussionMentionedPane_notification.graphql'
import type {DiscussionMentionedPane_viewer$key} from '../../../../__generated__/DiscussionMentionedPane_viewer.graphql'
import DiscussionMentionedPane from '../DiscussionMentionedPane'
import setUpPaneInRouter from './setUpPaneInRouter'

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
}

let mockThreadProps: ThreadMarkerProps | null
let mockComposerProps: ComposerMarkerProps | null
let mockMeetingCardMeeting: unknown

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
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
jest.mock('../../../../components/MeetingCard', () => ({
  __esModule: true,
  default: ({meeting}: {meeting: unknown}) => {
    mockMeetingCardMeeting = meeting
    return <div data-part='meeting card' />
  }
}))

const frozenNow = new Date('2026-12-06T10:00:00').getTime()
const {container, renderPaneInRouter, sectionLabels, headerMeta, sectionNote} =
  setUpPaneInRouter(frozenNow)

let consoleError: jest.SpyInstance

beforeEach(() => {
  mockThreadProps = null
  mockComposerProps = null
  mockMeetingCardMeeting = undefined
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  try {
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const kai = {id: 'user2', preferredName: 'Kai Tanaka'}
const mentionComment = {id: 'comment2', threadParentId: null, isActive: true, createdByUser: kai}
const retroTopicStage = {
  __typename: 'RetroDiscussStage',
  id: 'stage1',
  reflectionGroup: {title: 'Flaky CI pipeline'}
}
const runningRetro = {
  id: 'meeting1',
  name: 'Sprint 42 Retro',
  meetingType: 'retrospective',
  endedAt: null,
  viewerMeetingMember: {id: 'member1'},
  team: {name: 'C Team'}
}
const discussion = {stage: retroTopicStage}
const viewer = {id: 'user1'} as unknown as DiscussionMentionedPane_viewer$key

const renderPane = ({
  author = {preferredName: 'Kai Tanaka', picture: 'kai.png'} as object | null,
  comment = mentionComment as object,
  meeting = runningRetro as object,
  stage = retroTopicStage as object
} = {}) =>
  renderPaneInRouter(
    <DiscussionMentionedPane
      notification={
        {
          id: 'notification1',
          createdAt: '2026-12-06T09:00:00',
          author,
          comment,
          meeting,
          discussion: {...discussion, stage}
        } as unknown as DiscussionMentionedPane_notification$key
      }
      viewer={viewer}
    />
  )

const threadProps = () => mockThreadProps!
const replyBox = () => container.querySelector('[data-part="reply box"]')
const links = () => Array.from(container.querySelectorAll('a'))
const memberOfEndedMeeting = (meetingType: string) => ({
  ...runningRetro,
  meetingType,
  endedAt: '2026-12-06T09:30:00'
})

test('shows the mention in its topic, a reply box and the meeting', async () => {
  await renderPane()
  expect(sectionLabels()).toEqual(['Topic · Flaky CI pipeline', 'Meeting'])
  expect(container.querySelector('h2')!.textContent).toBe(
    'Kai Tanaka mentioned you in a discussion in Sprint 42 Retro'
  )
  expect(headerMeta()).toBe('C Team · 1 hour ago')
  const openLinks = links().filter(({textContent}) => textContent === 'Open discussion')
  expect(openLinks).toHaveLength(1)
  expect(openLinks[0]!.getAttribute('href')).toBe('/meet/meeting1/discuss/1')
  expect(threadProps().comment.id).toBe('comment2')
  expect(threadProps().hasItemBefore).toBe(true)
  expect(threadProps().canReply).toBe(true)
  expect(threadProps().viewer).toBe(viewer)
  const [topicSection, meetingSection] = Array.from(container.querySelectorAll('section'))
  expect(topicSection!.contains(replyBox())).toBe(true)
  expect(mockComposerProps!.replyTarget).toMatchObject({id: 'comment2', createdByUser: kai})
  expect(mockComposerProps!.discussion).toBe(threadProps().discussion)
  expect(mockComposerProps!.viewer).toBe(viewer)
  expect(sectionNote()).toBeNull()
  expect(meetingSection!.querySelector('[data-part="meeting card"]')).not.toBeNull()
  expect(mockMeetingCardMeeting).toMatchObject({id: 'meeting1', name: 'Sprint 42 Retro'})
})

test('names the discussion outside a retro', async () => {
  await renderPane({stage: {__typename: 'AgendaItemsStage', id: 'stage1'}})
  expect(sectionLabels()).toEqual(['Discussion', 'Meeting'])
})

test('an anonymous mention stays anonymous', async () => {
  await renderPane({author: null, comment: {...mentionComment, createdByUser: null}})
  expect(container.querySelector('h2')!.textContent).toBe(
    'Anonymous mentioned you in a discussion in Sprint 42 Retro'
  )
  expect(container.textContent).not.toContain('Kai')
  expect(mockComposerProps!.replyTarget!.createdByUser).toBeNull()
})

test('offers no reply box to someone not in the meeting', async () => {
  await renderPane({meeting: {...runningRetro, viewerMeetingMember: null}})
  expect(replyBox()).toBeNull()
  expect(mockComposerProps).toBeNull()
  expect(sectionNote()!.textContent).toBe('Reply once you’ve joined Sprint 42 Retro.')
  expect(threadProps().canReply).toBe(false)
})

test('offers no reply box once a retro has ended', async () => {
  await renderPane({meeting: memberOfEndedMeeting('retrospective')})
  expect(replyBox()).toBeNull()
  expect(sectionNote()!.textContent).toBe('Sprint 42 Retro has ended, so replies are closed.')
  expect(threadProps().canReply).toBe(false)
})

test('keeps the reply box in a standup that has ended', async () => {
  await renderPane({
    meeting: memberOfEndedMeeting('teamPrompt'),
    stage: {__typename: 'TeamPromptResponseStage', id: 'stage1'}
  })
  expect(replyBox()).not.toBeNull()
  expect(sectionNote()).toBeNull()
  expect(threadProps().canReply).toBe(true)
})

test('offers no reply box under a deleted comment', async () => {
  const deletedComment = {...mentionComment, isActive: false, createdByUser: null}
  await renderPane({comment: deletedComment})
  expect(replyBox()).toBeNull()
  expect(mockComposerProps).toBeNull()
  expect(sectionNote()).toBeNull()
  expect(threadProps().comment).toBe(deletedComment)
  expect(threadProps().canReply).toBe(false)
  expect(sectionLabels()).toEqual(['Topic · Flaky CI pipeline', 'Meeting'])
})
