import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import type {NotificationDetailPicker_notification$key} from '../../../../__generated__/NotificationDetailPicker_notification.graphql'
import type {NotificationDetailPicker_viewer$key} from '../../../../__generated__/NotificationDetailPicker_viewer.graphql'
import type {NotificationBurst} from '../../groupNotificationBursts'
import NotificationDetailPicker from '../NotificationDetailPicker'

let mockArchivedPaneViewer: unknown
let mockRemovalPaneViewer: unknown
let mockRemovalPaneBurst: unknown
let mockInvitationPaneViewer: unknown
let mockMentionPaneViewer: unknown
let mockResponsePaneViewer: unknown
let mockReplyPaneViewer: unknown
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
  default: ({viewer}: {viewer: unknown}) => {
    mockArchivedPaneViewer = viewer
    return 'Archived-team pane'
  }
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
  default: ({viewer, burst}: {viewer: unknown; burst: unknown}) => {
    mockRemovalPaneViewer = viewer
    mockRemovalPaneBurst = burst
    return 'Removal pane'
  }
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
  default: ({viewer}: {viewer: unknown}) => {
    mockInvitationPaneViewer = viewer
    return 'Invitation pane'
  }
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
  default: ({viewer}: {viewer: unknown}) => {
    mockMentionPaneViewer = viewer
    return 'Discussion mention pane'
  }
}))
jest.mock('../ResponseMentionedPane', () => ({
  __esModule: true,
  default: ({viewer}: {viewer: unknown}) => {
    mockResponsePaneViewer = viewer
    return 'Response mention pane'
  }
}))
jest.mock('../ResponseRepliedPane', () => ({
  __esModule: true,
  default: ({viewer}: {viewer: unknown}) => {
    mockReplyPaneViewer = viewer
    return 'Response reply pane'
  }
}))
jest.mock('../NotificationGenericPane', () => ({
  __esModule: true,
  default: ({burst}: {burst: unknown}) => {
    mockGenericPaneBurst = burst
    return 'Generic pane'
  }
}))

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

test('picks the time-limit pane for a time-limit notification, and the generic pane otherwise', () => {
  expect(renderPickedPane({MeetingStageTimeLimitEndPane_notification: {createdAt: 'now'}})).toBe(
    'Time-limit pane'
  )
  expect(renderPickedPane({MeetingStageTimeLimitEndPane_notification: null})).toBe('Generic pane')
})

test('picks the Team Health pane for a Team Health reminder', () => {
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: {meeting: {id: 'm1'}}
    })
  ).toBe('Team Health pane')
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null
    })
  ).toBe('Generic pane')
})

test('picks the archived-team pane for an archived team, and hands it the viewer', () => {
  mockArchivedPaneViewer = undefined
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null,
      TeamArchivedPane_notification: {team: {id: 'team1'}}
    })
  ).toBe('Archived-team pane')
  expect(mockArchivedPaneViewer).toBe(pickerViewer)
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null,
      TeamArchivedPane_notification: null
    })
  ).toBe('Generic pane')
})

test('picks the billing-leader pane for a billing-leader promotion', () => {
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null,
      TeamArchivedPane_notification: null,
      PromoteToBillingLeaderPane_notification: {organization: {id: 'org1'}}
    })
  ).toBe('Billing-leader pane')
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null,
      TeamArchivedPane_notification: null,
      PromoteToBillingLeaderPane_notification: null
    })
  ).toBe('Generic pane')
})

test('picks the payment pane for a rejected payment', () => {
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null,
      TeamArchivedPane_notification: null,
      PromoteToBillingLeaderPane_notification: null,
      PaymentRejectedPane_notification: {organization: {id: 'org1'}}
    })
  ).toBe('Payment pane')
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null,
      TeamArchivedPane_notification: null,
      PromoteToBillingLeaderPane_notification: null,
      PaymentRejectedPane_notification: null
    })
  ).toBe('Generic pane')
})

test('picks the removal pane for a removal, and hands it the viewer and the burst', () => {
  mockRemovalPaneViewer = undefined
  mockRemovalPaneBurst = undefined
  const designAndOps = {notificationIds: ['k1', 'k2'], unreadIds: [], teamNames: ['Design', 'Ops']}
  expect(
    renderPickedPane(
      {
        MeetingStageTimeLimitEndPane_notification: null,
        TeamHealthResponseDuePane_notification: null,
        TeamArchivedPane_notification: null,
        PromoteToBillingLeaderPane_notification: null,
        PaymentRejectedPane_notification: null,
        KickedOutPane_notification: {team: {name: 'Design'}}
      },
      designAndOps
    )
  ).toBe('Removal pane')
  expect(mockRemovalPaneViewer).toBe(pickerViewer)
  expect(mockRemovalPaneBurst).toBe(designAndOps)
  expect(
    renderPickedPane({
      MeetingStageTimeLimitEndPane_notification: null,
      TeamHealthResponseDuePane_notification: null,
      TeamArchivedPane_notification: null,
      PromoteToBillingLeaderPane_notification: null,
      PaymentRejectedPane_notification: null,
      KickedOutPane_notification: null
    })
  ).toBe('Generic pane')
})

test('picks the page-shared pane for a page-shared notification, and the generic pane otherwise', () => {
  const unmatchedEarlierPanes = {
    MeetingStageTimeLimitEndPane_notification: null,
    TeamHealthResponseDuePane_notification: null,
    TeamArchivedPane_notification: null,
    PromoteToBillingLeaderPane_notification: null,
    PaymentRejectedPane_notification: null,
    KickedOutPane_notification: null
  }
  expect(
    renderPickedPane({
      ...unmatchedEarlierPanes,
      PageAccessGrantedPane_notification: {page: {id: 'page:7'}}
    })
  ).toBe('Page-shared pane')
  expect(
    renderPickedPane({...unmatchedEarlierPanes, PageAccessGrantedPane_notification: null})
  ).toBe('Generic pane')
})

test('picks the access-request pane for a Page access request, and the generic pane otherwise', () => {
  const unmatchedEarlierPanes = {
    MeetingStageTimeLimitEndPane_notification: null,
    TeamHealthResponseDuePane_notification: null,
    TeamArchivedPane_notification: null,
    PromoteToBillingLeaderPane_notification: null,
    PaymentRejectedPane_notification: null,
    KickedOutPane_notification: null,
    PageAccessGrantedPane_notification: null
  }
  expect(
    renderPickedPane({
      ...unmatchedEarlierPanes,
      PageAccessRequestedPane_notification: {page: {id: 'page:9'}}
    })
  ).toBe('Access-request pane')
  expect(
    renderPickedPane({...unmatchedEarlierPanes, PageAccessRequestedPane_notification: null})
  ).toBe('Generic pane')
})

test('picks the Page mention pane for a Page mention, and the generic pane otherwise', () => {
  const unmatchedEarlierPanes = {
    MeetingStageTimeLimitEndPane_notification: null,
    TeamHealthResponseDuePane_notification: null,
    TeamArchivedPane_notification: null,
    PromoteToBillingLeaderPane_notification: null,
    PaymentRejectedPane_notification: null,
    KickedOutPane_notification: null,
    PageAccessGrantedPane_notification: null,
    PageAccessRequestedPane_notification: null
  }
  expect(
    renderPickedPane({
      ...unmatchedEarlierPanes,
      PageMentionedPane_notification: {page: {id: 'page:7'}}
    })
  ).toBe('Page mention pane')
  expect(renderPickedPane({...unmatchedEarlierPanes, PageMentionedPane_notification: null})).toBe(
    'Generic pane'
  )
})

test('picks the task pane for a task notification, and the generic pane otherwise', () => {
  expect(renderPickedPane({TaskInvolvesPane_notification: {task: {id: 'task1'}}})).toBe('Task pane')
  expect(renderPickedPane({TaskInvolvesPane_notification: null})).toBe('Generic pane')
})

test('picks the invitation pane for a team invitation, and the generic pane otherwise', () => {
  expect(renderPickedPane({TeamInvitationPane_notification: {team: {id: 'team1'}}})).toBe(
    'Invitation pane'
  )
  expect(renderPickedPane({TeamInvitationPane_notification: null})).toBe('Generic pane')
})

test('hands the invitation pane the viewer', () => {
  mockInvitationPaneViewer = undefined
  renderPickedPane({TeamInvitationPane_notification: {team: {id: 'team1'}}})
  expect(mockInvitationPaneViewer).toBe(pickerViewer)
})

test('picks the prompt pane for a join prompt, and the generic pane otherwise', () => {
  expect(renderPickedPane({PromptToJoinOrgPane_notification: {activeDomain: 'acme.co'}})).toBe(
    'Join-prompt pane'
  )
  expect(renderPickedPane({PromptToJoinOrgPane_notification: null})).toBe('Generic pane')
})

test('picks the request pane for a join request, and the generic pane otherwise', () => {
  expect(renderPickedPane({RequestToJoinOrgPane_notification: {email: 'kai@acme.co'}})).toBe(
    'Join-request pane'
  )
  expect(renderPickedPane({RequestToJoinOrgPane_notification: null})).toBe('Generic pane')
})

test('picks the discussion mention pane for a mention, and the generic pane otherwise', () => {
  expect(
    renderPickedPane({DiscussionMentionedPane_notification: {comment: {id: 'comment2'}}})
  ).toBe('Discussion mention pane')
  expect(renderPickedPane({DiscussionMentionedPane_notification: null})).toBe('Generic pane')
})

test('hands the discussion mention pane the viewer', () => {
  mockMentionPaneViewer = undefined
  renderPickedPane({DiscussionMentionedPane_notification: {comment: {id: 'comment2'}}})
  expect(mockMentionPaneViewer).toBe(pickerViewer)
})

test('picks the response mention pane for a mention in an answer, and the generic pane otherwise', () => {
  expect(
    renderPickedPane({ResponseMentionedPane_notification: {response: {id: 'response1'}}})
  ).toBe('Response mention pane')
  expect(renderPickedPane({ResponseMentionedPane_notification: null})).toBe('Generic pane')
})

test('hands the response mention pane the viewer', () => {
  mockResponsePaneViewer = undefined
  renderPickedPane({ResponseMentionedPane_notification: {response: {id: 'response1'}}})
  expect(mockResponsePaneViewer).toBe(pickerViewer)
})

test('picks the reply pane for a reply to your answer, and the generic pane otherwise', () => {
  expect(renderPickedPane({ResponseRepliedPane_notification: {comment: {id: 'comment9'}}})).toBe(
    'Response reply pane'
  )
  expect(renderPickedPane({ResponseRepliedPane_notification: null})).toBe('Generic pane')
})

test('hands the reply pane the viewer', () => {
  mockReplyPaneViewer = undefined
  renderPickedPane({ResponseRepliedPane_notification: {comment: {id: 'comment9'}}})
  expect(mockReplyPaneViewer).toBe(pickerViewer)
})

test('hands the burst to the generic pane', () => {
  const designAndOps = {notificationIds: ['k1', 'k2'], unreadIds: [], teamNames: ['Design', 'Ops']}
  expect(renderPickedPane({PaymentRejectedPane_notification: null}, designAndOps)).toBe(
    'Generic pane'
  )
  expect(mockGenericPaneBurst).toBe(designAndOps)
})
