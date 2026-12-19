import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import type {NotificationDetailPicker_notification$key} from '../../../../__generated__/NotificationDetailPicker_notification.graphql'
import type {NotificationDetailPicker_viewer$key} from '../../../../__generated__/NotificationDetailPicker_viewer.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {NotificationBurst} from '../../groupNotificationBursts'
import NotificationDetailPicker from '../NotificationDetailPicker'

let mockGenericPaneBurst: unknown
const pickerViewer = {organizations: [{id: 'org1', name: 'Acme'}]}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../MeetingStageTimeLimitEndPane', () => ({
  __esModule: true,
  default: () => 'Time-limit pane'
}))
jest.mock('../TeamHealthResponseDuePane', () => ({
  __esModule: true,
  default: () => 'Team Health pane'
}))
jest.mock('../TeamArchivedPane', () => ({
  __esModule: true,
  default: () => 'Archived-team pane'
}))
jest.mock('../PromoteToBillingLeaderPane', () => ({
  __esModule: true,
  default: () => 'Billing-leader pane'
}))
jest.mock('../PaymentRejectedPane', () => ({
  __esModule: true,
  default: () => 'Payment pane'
}))
jest.mock('../KickedOutPane', () => ({
  __esModule: true,
  default: () => 'Removal pane'
}))
jest.mock('../PageAccessGrantedPane', () => ({
  __esModule: true,
  default: () => 'Page-shared pane'
}))
jest.mock('../PageAccessRequestedPane', () => ({
  __esModule: true,
  default: () => 'Access-request pane'
}))
jest.mock('../PageMentionedPane', () => ({
  __esModule: true,
  default: () => 'Page mention pane'
}))
jest.mock('../TaskInvolvesPane', () => ({
  __esModule: true,
  default: () => 'Task pane'
}))
jest.mock('../TeamInvitationPane', () => ({
  __esModule: true,
  default: () => 'Invitation pane'
}))
jest.mock('../PromptToJoinOrgPane', () => ({
  __esModule: true,
  default: () => 'Join-prompt pane'
}))
jest.mock('../RequestToJoinOrgPane', () => ({
  __esModule: true,
  default: () => 'Join-request pane'
}))
jest.mock('../DiscussionMentionedPane', () => ({
  __esModule: true,
  default: () => 'Discussion mention pane'
}))
jest.mock('../ResponseMentionedPane', () => ({
  __esModule: true,
  default: () => 'Response mention pane'
}))
jest.mock('../ResponseRepliedPane', () => ({
  __esModule: true,
  default: () => 'Response reply pane'
}))
jest.mock('../NotificationGenericPane', () => ({
  __esModule: true,
  default: ({burst}: {burst: unknown}) => {
    mockGenericPaneBurst = burst
    return 'Generic pane'
  }
}))

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const renderPickedPane = (pickerData: object, burst: NotificationBurst | null = null) => {
  const container = document.createElement('div')
  const root = createRoot(container)
  act(() =>
    root.render(
      <NotificationDetailPicker
        notification={pickerData as unknown as NotificationDetailPicker_notification$key}
        viewer={pickerViewer as unknown as NotificationDetailPicker_viewer$key}
        burst={burst}
      />
    )
  )
  const pickedPaneText = container.textContent
  act(() => root.unmount())
  return pickedPaneText
}

test.each([
  ['MeetingStageTimeLimitEndPane_notification', {createdAt: 'now'}, 'Time-limit pane'],
  ['TeamHealthResponseDuePane_notification', {meeting: {id: 'm1'}}, 'Team Health pane'],
  ['TeamArchivedPane_notification', {team: {id: 'team1'}}, 'Archived-team pane'],
  ['PromoteToBillingLeaderPane_notification', {organization: {id: 'org1'}}, 'Billing-leader pane'],
  ['PaymentRejectedPane_notification', {organization: {id: 'org1'}}, 'Payment pane'],
  ['KickedOutPane_notification', {team: {name: 'Design'}}, 'Removal pane'],
  ['PageAccessGrantedPane_notification', {page: {id: 'page:7'}}, 'Page-shared pane'],
  ['PageAccessRequestedPane_notification', {page: {id: 'page:9'}}, 'Access-request pane'],
  ['PageMentionedPane_notification', {page: {id: 'page:7'}}, 'Page mention pane'],
  ['TaskInvolvesPane_notification', {task: {id: 'task1'}}, 'Task pane'],
  ['TeamInvitationPane_notification', {team: {id: 'team1'}}, 'Invitation pane'],
  ['PromptToJoinOrgPane_notification', {activeDomain: 'acme.co'}, 'Join-prompt pane'],
  ['RequestToJoinOrgPane_notification', {email: 'kai@acme.co'}, 'Join-request pane'],
  ['DiscussionMentionedPane_notification', {comment: {id: 'comment2'}}, 'Discussion mention pane'],
  ['ResponseMentionedPane_notification', {response: {id: 'response1'}}, 'Response mention pane'],
  ['ResponseRepliedPane_notification', {comment: {id: 'comment9'}}, 'Response reply pane']
])(
  'picks the right pane for %s, and the generic pane without it',
  (fragmentKey, fragment, paneText) => {
    expect(renderPickedPane({[fragmentKey]: fragment})).toBe(paneText)
    expect(renderPickedPane({[fragmentKey]: null})).toBe('Generic pane')
  }
)

test('hands the burst to the generic pane', () => {
  const designAndOps = {notificationIds: ['k1', 'k2'], unreadIds: [], teamNames: ['Design', 'Ops']}
  renderPickedPane({}, designAndOps)
  expect(mockGenericPaneBurst).toBe(designAndOps)
})
