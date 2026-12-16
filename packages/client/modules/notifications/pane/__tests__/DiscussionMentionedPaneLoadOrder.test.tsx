import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import type {DiscussionMentionedPane_notification$key} from '../../../../__generated__/DiscussionMentionedPane_notification.graphql'
import type {DiscussionMentionedPane_viewer$key} from '../../../../__generated__/DiscussionMentionedPane_viewer.graphql'
import sleep from '../../../../utils/sleep'
import DiscussionMentionedPane from '../DiscussionMentionedPane'
import setUpPaneInRouter from './setUpPaneInRouter'

type DeliverModule = (loadedModule: {__esModule: true; default: unknown}) => void

let mockLoadThread: (() => void) | undefined
let mockLoadComposer: (() => void) | undefined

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
jest.mock('../../../../components/MeetingCard', () => ({
  __esModule: true,
  default: () => <div data-part='meeting card' />
}))
jest.mock('../NotificationCommentThread', () => ({
  __esModule: true,
  then: (deliverModule: DeliverModule) => {
    mockLoadThread = () =>
      deliverModule({
        __esModule: true,
        default: ({children}: {children?: ReactNode}) => <div data-part='thread'>{children}</div>
      })
  }
}))
jest.mock('../NotificationReplyComposer', () => ({
  __esModule: true,
  then: (deliverModule: DeliverModule) => {
    mockLoadComposer = () =>
      deliverModule({__esModule: true, default: () => <div data-part='reply box' />})
  }
}))

const frozenNow = new Date('2026-12-06T10:00:00').getTime()
const {container, renderPaneInRouter, sectionLabels} = setUpPaneInRouter(frozenNow)

const notification = {
  id: 'notification1',
  createdAt: '2026-12-06T09:00:00',
  author: {preferredName: 'Kai Tanaka', picture: 'kai.png'},
  comment: {
    id: 'comment2',
    threadParentId: null,
    isActive: true,
    createdByUser: {id: 'user2', preferredName: 'Kai Tanaka'}
  },
  meeting: {
    id: 'meeting1',
    name: 'Sprint 42 Retro',
    meetingType: 'retrospective',
    endedAt: null,
    viewerMeetingMember: {id: 'member1'},
    team: {name: 'C Team'}
  },
  discussion: {
    stage: {
      __typename: 'RetroDiscussStage',
      id: 'stage1',
      reflectionGroup: {title: 'Flaky CI pipeline'}
    }
  }
} as unknown as DiscussionMentionedPane_notification$key
const viewer = {id: 'user1'} as unknown as DiscussionMentionedPane_viewer$key

const part = (name: string) => container.querySelector(`[data-part="${name}"]`)
const finishLoading = (loadChunk: (() => void) | undefined) =>
  act(async () => {
    loadChunk!()
    await sleep(0)
  })

test('draws the topic, its reply box and the meeting together once every chunk has loaded', async () => {
  await renderPaneInRouter(<DiscussionMentionedPane notification={notification} viewer={viewer} />)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Kai Tanaka mentioned you in a discussion in Sprint 42 Retro'
  )
  expect(sectionLabels()).toEqual([])
  expect(part('meeting card')).toBeNull()

  await finishLoading(mockLoadThread)
  expect(sectionLabels()).toEqual([])
  expect(part('meeting card')).toBeNull()

  await finishLoading(mockLoadComposer)
  expect(sectionLabels()).toEqual(['Topic · Flaky CI pipeline', 'Meeting'])
  expect(part('thread')).not.toBeNull()
  expect(part('reply box')).not.toBeNull()
  expect(part('meeting card')).not.toBeNull()
})
