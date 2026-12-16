import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import type {ResponseRepliedPane_notification$key} from '../../../../__generated__/ResponseRepliedPane_notification.graphql'
import type {ResponseRepliedPane_viewer$key} from '../../../../__generated__/ResponseRepliedPane_viewer.graphql'
import sleep from '../../../../utils/sleep'
import ResponseRepliedPane from '../ResponseRepliedPane'
import setUpPaneInRouter from './setUpPaneInRouter'

type DeliverModule = (loadedModule: {__esModule: true; default: unknown}) => void

let mockLoadCard: (() => void) | undefined
let mockLoadThread: (() => void) | undefined
let mockLoadComposer: (() => void) | undefined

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
  then: (deliverModule: DeliverModule) => {
    mockLoadCard = () =>
      deliverModule({__esModule: true, default: () => <article data-part='response card' />})
  }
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
  createdAt: '2026-12-06T07:00:00',
  author: {preferredName: 'Ana Lopez', picture: 'ana.png'},
  comment: {
    id: 'comment9',
    threadParentId: null,
    isActive: true,
    createdByUser: {id: 'user2', preferredName: 'Ana Lopez'}
  },
  response: {id: 'response1'},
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
            id: 'stage-viewer',
            teamMember: {userId: 'user1'},
            responses: [
              {id: 'response1', sharedAt: '2026-12-06T08:00:00', updatedAt: '2026-12-06T08:00:00'}
            ],
            discussion: {id: 'discussion-viewer'}
          }
        ]
      }
    ]
  }
} as unknown as ResponseRepliedPane_notification$key
const viewer = {id: 'user1'} as unknown as ResponseRepliedPane_viewer$key

const part = (name: string) => container.querySelector(`[data-part="${name}"]`)
const finishLoading = (loadChunk: (() => void) | undefined) =>
  act(async () => {
    loadChunk!()
    await sleep(0)
  })
const drawnParts = () => ({
  card: part('response card'),
  thread: part('thread'),
  box: part('reply box'),
  sections: sectionLabels()
})
const nothingDrawn = {card: null, thread: null, box: null, sections: []}

test('draws your answer, their reply and its box together once every chunk has loaded', async () => {
  await renderPaneInRouter(<ResponseRepliedPane notification={notification} viewer={viewer} />)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez replied to your response in Daily Standup'
  )
  expect(drawnParts()).toEqual(nothingDrawn)

  await finishLoading(mockLoadCard)
  expect(drawnParts()).toEqual(nothingDrawn)

  await finishLoading(mockLoadThread)
  expect(drawnParts()).toEqual(nothingDrawn)

  await finishLoading(mockLoadComposer)
  expect(drawnParts()).toEqual({
    card: expect.any(Element),
    thread: expect.any(Element),
    box: expect.any(Element),
    sections: ['Reply']
  })
})
