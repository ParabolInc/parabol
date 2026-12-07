import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import type {ResponseMentionedPane_notification$key} from '../../../../__generated__/ResponseMentionedPane_notification.graphql'
import type {ResponseMentionedPane_viewer$key} from '../../../../__generated__/ResponseMentionedPane_viewer.graphql'
import sleep from '../../../../utils/sleep'
import ResponseMentionedPane from '../ResponseMentionedPane'
import setUpPaneInRouter from './setUpPaneInRouter'

type DeliverModule = (loadedModule: {__esModule: true; default: unknown}) => void

let mockLoadCard: (() => void) | undefined
let mockLoadComposer: (() => void) | undefined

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
  then: (deliverModule: DeliverModule) => {
    mockLoadCard = () =>
      deliverModule({__esModule: true, default: () => <article data-part='response card' />})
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
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

const sharedTimes = {sharedAt: '2026-12-06T08:00:00', updatedAt: '2026-12-06T08:00:00'}
const notification = {
  id: 'notification1',
  createdAt: '2026-12-06T07:00:00',
  response: {
    id: 'response1',
    userId: 'user2',
    user: {preferredName: 'Lee Park', picture: 'lee.png'}
  },
  meeting: {
    id: 'meeting1',
    name: 'Daily Standup',
    meetingType: 'teamPrompt',
    endedAt: null,
    viewerMeetingMember: {id: 'member1'},
    team: {name: 'C Team'},
    prompts: [],
    phases: [
      {
        stages: [
          {
            id: 'stage-lee',
            teamMember: {userId: 'user2'},
            responses: [{id: 'response1', ...sharedTimes}],
            discussion: {id: 'discussion-lee'}
          }
        ]
      }
    ]
  }
} as unknown as ResponseMentionedPane_notification$key
const viewer = {id: 'user1'} as unknown as ResponseMentionedPane_viewer$key

const part = (name: string) => container.querySelector(`[data-part="${name}"]`)
const finishLoading = (loadChunk: (() => void) | undefined) =>
  act(async () => {
    loadChunk!()
    await sleep(0)
  })

test('draws their answer and its reply box together once both chunks have loaded', async () => {
  await renderPaneInRouter(<ResponseMentionedPane notification={notification} viewer={viewer} />)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Lee Park mentioned you in their response in Daily Standup'
  )
  expect(part('response card')).toBeNull()
  expect(part('reply box')).toBeNull()

  await finishLoading(mockLoadCard)
  expect(part('response card')).toBeNull()
  expect(part('reply box')).toBeNull()

  await finishLoading(mockLoadComposer)
  expect(part('response card')).not.toBeNull()
  expect(part('reply box')).not.toBeNull()
})
