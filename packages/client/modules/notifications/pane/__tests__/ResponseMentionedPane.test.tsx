import '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {ResponseMentionedPane_notification$key} from '../../../../__generated__/ResponseMentionedPane_notification.graphql'
import type {ResponseMentionedPane_viewer$key} from '../../../../__generated__/ResponseMentionedPane_viewer.graphql'
import {TEAM_UPDATES_COLUMN} from '../../../../components/TeamPrompt/structured/teamUpdatesLayout'
import ResponseMentionedPane from '../ResponseMentionedPane'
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
interface ComposerMarkerProps {
  discussion: unknown
  viewer: unknown
  replyTarget: unknown
  editorRef: unknown
}

let mockCardProps: CardMarkerProps | null
let mockComposerProps: ComposerMarkerProps | null

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () =>
  jest
    .requireActual('./setUpPaneInRouter')
    .contentPickerRendering('../../content/ResponseMentionedContent')
)
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../NotificationResponseCard', () => ({
  __esModule: true,
  default: (props: CardMarkerProps) => {
    mockCardProps = props
    return <article data-part='response card' />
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
const {container, renderPaneInRouter, headerMeta, noteLine} = setUpPaneInRouter(frozenNow)

let consoleError: jest.SpyInstance

beforeEach(() => {
  mockCardProps = null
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
const leeStage = {
  id: 'stage-lee',
  teamMember: {userId: 'user2'},
  responses: [{id: 'response1', ...sharedTimes}],
  discussion: {id: 'discussion-lee'}
}
const viewerStage = {
  id: 'stage-viewer',
  teamMember: {userId: 'user1'},
  responses: [{id: 'response9', ...sharedTimes}],
  discussion: {id: 'discussion-viewer'}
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
  phases: [{stages: [viewerStage, leeStage]}]
}
const viewer = {id: 'user1'} as unknown as ResponseMentionedPane_viewer$key

const renderPane = ({
  meeting = runningStandup as object,
  response = {
    id: 'response1',
    userId: 'user2',
    user: {preferredName: 'Lee Park', picture: 'lee.png'}
  }
} = {}) =>
  renderPaneInRouter(
    <ResponseMentionedPane
      notification={
        {
          id: 'notification1',
          createdAt: '2026-12-06T07:00:00',
          response,
          meeting
        } as unknown as ResponseMentionedPane_notification$key
      }
      viewer={viewer}
    />
  )

const cardProps = () => mockCardProps!
const replyBox = () => container.querySelector('[data-part="reply box"]')
const links = () => Array.from(container.querySelectorAll('a'))
const withStages = (stages: object[]) => ({...runningStandup, phases: [{stages}]})

test('shows their shared answers and a box that comments on their answer', async () => {
  await renderPane()
  expect(cardProps().stage).toBe(leeStage)
  expect(cardProps().isShared).toBe(true)
  expect(cardProps().prompts).toBe(prompts)
  expect(cardProps().label).toBe('Response')
  expect(cardProps().title).toBeUndefined()
  expect(cardProps().discussionHref).toBe('/meet/meeting1/responses?responseId=response1')
  expect(container.querySelector('h2')!.textContent).toBe(
    'Lee Park mentioned you in their response in Daily Standup'
  )
  expect(headerMeta()).toBe('C Team · 3 hours ago')
  const seeResponseLinks = links().filter(({textContent}) => textContent === 'See their response')
  expect(seeResponseLinks).toHaveLength(1)
  expect(seeResponseLinks[0]!.getAttribute('href')).toBe(
    '/meet/meeting1/responses?responseId=response1'
  )
  expect(replyBox()).not.toBeNull()
  expect(replyBox()!.parentElement!.className).toBe(TEAM_UPDATES_COLUMN)
  expect(mockComposerProps!.replyTarget).toBeNull()
  expect(mockComposerProps!.discussion).toBe(leeStage.discussion)
  expect(mockComposerProps!.viewer).toBe(viewer)
  expect(noteLine()).toBeNull()
})

test('hands the card and the box one editor ref, so Reply reaches the box', async () => {
  await renderPane()
  expect(mockComposerProps!.editorRef).toBeDefined()
  expect(cardProps().editorRef).toBe(mockComposerProps!.editorRef)
})

test('says the answer is no longer shared, with no card and no reply box', async () => {
  const unsharedMention = {
    ...leeStage,
    responses: [
      {id: 'response1', sharedAt: null, updatedAt: '2026-12-06T08:00:00'},
      {id: 'response2', ...sharedTimes}
    ]
  }
  await renderPane({meeting: withStages([viewerStage, unsharedMention])})
  expect(cardProps().stage).toBe(unsharedMention)
  expect(cardProps().isShared).toBe(false)
  expect(replyBox()).toBeNull()
  expect(mockComposerProps).toBeNull()
  expect(noteLine()).toBeNull()
})

test('says the answer is no longer shared when its author has no stage', async () => {
  await renderPane({meeting: withStages([viewerStage])})
  expect(cardProps().stage).toBeNull()
  expect(cardProps().isShared).toBe(false)
  expect(replyBox()).toBeNull()
  expect(noteLine()).toBeNull()
})

test('offers no reply box to someone not in the stand-up yet', async () => {
  await renderPane({meeting: {...runningStandup, viewerMeetingMember: null}})
  expect(cardProps().isShared).toBe(true)
  expect(replyBox()).toBeNull()
  expect(mockComposerProps).toBeNull()
  expect(noteLine()!.textContent).toBe('Reply once you’ve joined Daily Standup.')
  expect(noteLine()!.closest('p')!.parentElement!.className).toBe(TEAM_UPDATES_COLUMN)
})

test('keeps the reply box after the stand-up ends', async () => {
  await renderPane({meeting: {...runningStandup, endedAt: '2026-12-06T09:30:00'}})
  expect(replyBox()).not.toBeNull()
  expect(noteLine()).toBeNull()
})

test('offers no reply box once the stand-up has ended to someone who never joined', async () => {
  await renderPane({
    meeting: {...runningStandup, endedAt: '2026-12-06T09:30:00', viewerMeetingMember: null}
  })
  expect(replyBox()).toBeNull()
  expect(noteLine()!.textContent).toBe('Daily Standup has ended, so replies are closed.')
})
