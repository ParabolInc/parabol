import type {getNotificationFacets_notification$data} from '../../../__generated__/getNotificationFacets_notification.graphql'
import AcceptTeamInvitationMutation from '../../../mutations/AcceptTeamInvitationMutation'
import RequestToJoinDomainMutation from '../../../mutations/RequestToJoinDomainMutation'
import openRequestToJoinOrgReview from '../../../utils/openRequestToJoinOrgReview'
import KickedOutContent from '../content/KickedOutContent'
import type {NotificationContent} from '../content/NotificationContent'
import PageAccessGrantedContent from '../content/PageAccessGrantedContent'
import PageAccessRequestedContent from '../content/PageAccessRequestedContent'
import PaymentRejectedContent from '../content/PaymentRejectedContent'
import PromoteToBillingLeaderContent from '../content/PromoteToBillingLeaderContent'
import PromptToJoinOrgContent from '../content/PromptToJoinOrgContent'
import RequestToJoinOrgContent from '../content/RequestToJoinOrgContent'
import TeamArchivedContent from '../content/TeamArchivedContent'
import TeamInvitationContent from '../content/TeamInvitationContent'
import getNotificationScope from '../getNotificationScope'
import {captureNotificationContent} from './captureNotificationContent'

let mockFragmentData: object
const mockNavigate = jest.fn()
const mockAtmosphere = {}

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockFragmentData
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => mockAtmosphere
}))
jest.mock('../../../mutations/AcceptTeamInvitationMutation', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../../mutations/RequestToJoinDomainMutation', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../../utils/openRequestToJoinOrgReview', () => ({
  __esModule: true,
  default: jest.fn()
}))

beforeEach(() => {
  jest.clearAllMocks()
})

const commenterAccess = {viewer: 'commenter', public: null}
const commenterRoadmap = {id: 'page:7', title: 'Roadmap', access: commenterAccess}

const getOnAct = ({action}: NotificationContent) => {
  if (!action || !('onAct' in action)) throw new Error('The content has no onAct action')
  return action.onAct
}

test.each([
  [
    'a removal from a team',
    KickedOutContent,
    {
      evictor: {preferredName: 'Dana Lee', picture: 'dana.png'},
      organization: {name: 'Globex'},
      team: {name: 'Platform'}
    },
    {
      messageText: 'Dana Lee removed you from the Platform team',
      boldTexts: ['Dana Lee', 'Platform'],
      place: 'Platform',
      action: null,
      avatar: {kind: 'person', picture: 'dana.png'}
    }
  ],
  [
    'an archived team with an archivor',
    TeamArchivedContent,
    {
      archivor: {preferredName: 'Dana Lee', picture: 'dana.png'},
      team: {name: 'Growth'}
    },
    {
      messageText: 'Dana Lee archived the team Growth',
      boldTexts: ['Dana Lee', 'Growth'],
      place: 'Growth',
      action: null,
      avatar: {kind: 'person', picture: 'dana.png'}
    }
  ],
  [
    'an archived team without an archivor',
    TeamArchivedContent,
    {archivor: null, team: {name: 'Growth'}},
    {
      messageText: 'The team Growth was archived',
      boldTexts: ['Growth'],
      place: 'Growth',
      action: null,
      avatar: {kind: 'parabol'}
    }
  ],
  [
    'a team invitation',
    TeamInvitationContent,
    {
      id: 'notification1',
      invitation: {token: 'token1', inviter: {preferredName: 'Ana Lopez', picture: 'ana.png'}},
      team: {name: 'Platform'}
    },
    {
      messageText: 'Ana Lopez invited you to the Platform team',
      boldTexts: ['Ana Lopez', 'Platform'],
      place: 'Platform',
      action: {label: 'Accept invitation'},
      avatar: {kind: 'person', picture: 'ana.png'}
    }
  ],
  [
    'a promotion to billing leader',
    PromoteToBillingLeaderContent,
    {organization: {id: 'org1', name: 'Acme', picture: 'acme.png'}},
    {
      messageText: 'You’ve been promoted to billing leader for Acme',
      boldTexts: ['Acme'],
      place: 'Acme',
      action: {label: 'See organization', href: '/me/organizations/org1'},
      avatar: {kind: 'organization', picture: 'acme.png'}
    }
  ],
  [
    'a rejected payment',
    PaymentRejectedContent,
    {brand: 'Visa', last4: '4242', organization: {id: 'org1', name: 'Acme'}},
    {
      messageText: 'Your Visa card ending in 4242 was rejected',
      boldTexts: ['Visa', '4242'],
      place: 'Acme',
      action: {label: 'Update payment method', href: '/me/organizations/org1'},
      avatar: {kind: 'parabol'}
    }
  ],
  [
    'a prompt to join an organization',
    PromptToJoinOrgContent,
    {activeDomain: 'acme.co'},
    {
      messageText: 'Your teammates at acme.co use Parabol',
      boldTexts: ['acme.co'],
      place: null,
      action: {label: 'Request to join'},
      avatar: {kind: 'parabol'}
    }
  ],
  [
    'a join request without a name',
    RequestToJoinOrgContent,
    {name: null, email: 'kai@acme.co', picture: null, domainJoinRequestId: 'request1'},
    {
      messageText: 'kai@acme.co wants to join your organization',
      boldTexts: ['kai@acme.co'],
      place: null,
      action: {label: 'Review kai@acme.co'},
      avatar: {kind: 'person', picture: null}
    }
  ],
  [
    'a join request with a name',
    RequestToJoinOrgContent,
    {name: 'Kai Tanaka', email: 'kai@acme.co', picture: 'kai.png', domainJoinRequestId: 'request1'},
    {
      messageText: 'Kai Tanaka wants to join your organization',
      boldTexts: ['Kai Tanaka'],
      action: {label: 'Review kai@acme.co'},
      avatar: {kind: 'person', picture: 'kai.png'}
    }
  ],
  [
    'access granted to a page',
    PageAccessGrantedContent,
    {
      ownerName: 'Ana Lopez',
      ownerPicture: 'ana.png',
      role: 'commenter',
      page: commenterRoadmap
    },
    {
      messageText: 'Ana Lopez invited you to comment on the page Roadmap',
      boldTexts: ['Ana Lopez', 'comment on', 'Roadmap'],
      place: 'Roadmap',
      action: {label: 'View page', href: '/pages/roadmap-7'},
      avatar: {kind: 'person', picture: 'ana.png'}
    }
  ],
  [
    'access granted to an untitled page',
    PageAccessGrantedContent,
    {
      ownerName: 'Ana Lopez',
      ownerPicture: null,
      role: 'viewer',
      page: {...commenterRoadmap, title: null}
    },
    {
      messageText: 'Ana Lopez invited you to view the page <Untitled>',
      boldTexts: ['Ana Lopez', 'view', '<Untitled>'],
      place: null,
      action: {label: 'View page', href: '/pages/7'}
    }
  ],
  [
    'a request for access to a page',
    PageAccessRequestedContent,
    {
      name: 'Riley Chen',
      email: 'riley@acme.co',
      picture: 'riley.png',
      role: 'viewer',
      page: {id: 'page:9', title: 'Q4 plan', isSyncedBlock: false}
    },
    {
      messageText: 'Riley Chen requested to view Q4 plan',
      boldTexts: ['Riley Chen', 'view', 'Q4 plan'],
      place: 'Q4 plan',
      action: {label: 'Review permissions', href: '/pages/q4-plan-9?share'},
      avatar: {kind: 'person', picture: 'riley.png'}
    }
  ],
  [
    'a request for access from someone without a name',
    PageAccessRequestedContent,
    {
      name: null,
      email: 'riley@acme.co',
      picture: null,
      role: 'editor',
      page: {id: 'page:9', title: 'Q4 plan', isSyncedBlock: false}
    },
    {messageText: 'riley@acme.co requested to edit Q4 plan'}
  ],
  [
    'a request for access to a synced block without a title',
    PageAccessRequestedContent,
    {
      name: 'Riley Chen',
      email: 'riley@acme.co',
      picture: null,
      role: 'viewer',
      page: {id: 'page:9', title: '', isSyncedBlock: true}
    },
    {
      messageText: 'Riley Chen wants to view the synced block <Untitled>',
      boldTexts: ['Riley Chen', '<Untitled>'],
      place: null,
      action: {label: 'Review permissions', href: '/pages/9?share'}
    }
  ]
])('describes %s', (_caseName, ContentComponent, fixture, expectedContent) => {
  mockFragmentData = fixture
  const capturedNotification = captureNotificationContent((render) => (
    <ContentComponent notification={{} as never}>{render}</ContentComponent>
  ))
  expect({
    ...capturedNotification.content,
    messageText: capturedNotification.messageText,
    boldTexts: capturedNotification.boldTexts
  }).toMatchObject(expectedContent)
})

const capturePageSharedContent = (access: object) => {
  mockFragmentData = {
    ownerName: 'Ana Lopez',
    ownerPicture: 'ana.png',
    role: 'commenter',
    page: {...commenterRoadmap, access}
  }
  return captureNotificationContent((render) => (
    <PageAccessGrantedContent notification={{} as never}>{render}</PageAccessGrantedContent>
  ))
}

test('offers View page only while the viewer can open the Page', () => {
  const {content, messageText} = capturePageSharedContent({viewer: null, public: null})
  expect(content.action).toBeNull()
  expect(messageText).toBe('Ana Lopez invited you to comment on the page Roadmap')
  expect(content.place).toBe('Roadmap')
})

test('a Page still open through its public link keeps View page', () => {
  const {content} = capturePageSharedContent({viewer: null, public: 'viewer'})
  expect(content.action).toEqual({label: 'View page', href: '/pages/roadmap-7'})
})

test('accepting an invitation runs the mutation the bell runs', () => {
  mockFragmentData = {
    id: 'notification1',
    invitation: {token: 'token1', inviter: {preferredName: 'Ana Lopez', picture: null}},
    team: {name: 'Platform'}
  }
  const {content} = captureNotificationContent((render) => (
    <TeamInvitationContent notification={{} as never}>{render}</TeamInvitationContent>
  ))
  getOnAct(content)()
  expect(AcceptTeamInvitationMutation).toHaveBeenCalledWith(
    mockAtmosphere,
    {notificationId: 'notification1', invitationToken: 'token1'},
    {navigate: mockNavigate}
  )
})

test('requesting to join runs the mutation the bell runs', () => {
  mockFragmentData = {activeDomain: 'acme.co'}
  const {content} = captureNotificationContent((render) => (
    <PromptToJoinOrgContent notification={{} as never}>{render}</PromptToJoinOrgContent>
  ))
  getOnAct(content)()
  expect(RequestToJoinDomainMutation).toHaveBeenCalledWith(mockAtmosphere, {})
})

test('reviewing a join request opens the masked review', () => {
  mockFragmentData = {
    name: null,
    email: 'kai@acme.co',
    picture: null,
    domainJoinRequestId: 'request1'
  }
  const {content} = captureNotificationContent((render) => (
    <RequestToJoinOrgContent notification={{} as never}>{render}</RequestToJoinOrgContent>
  ))
  getOnAct(content)()
  expect(openRequestToJoinOrgReview).toHaveBeenCalledWith(mockNavigate, 'request1')
})

test.each([
  ['access granted', 'NotifyPageAccessGranted', PageAccessGrantedContent, ''],
  ['access granted', 'NotifyPageAccessGranted', PageAccessGrantedContent, null],
  ['an access request', 'NotifyPageAccessRequested', PageAccessRequestedContent, ''],
  ['an access request', 'NotifyPageAccessRequested', PageAccessRequestedContent, null]
])(
  '%s names an untitled Page as the Page filter does (title %p)',
  (_caseName, typename, ContentComponent, title) => {
    const page = {id: 'page:9', title, isSyncedBlock: false, access: commenterAccess}
    mockFragmentData = {ownerName: 'Ana Lopez', name: 'Riley Chen', role: 'viewer', page}
    const {boldTexts} = captureNotificationContent((render) => (
      <ContentComponent notification={{} as never}>{render}</ContentComponent>
    ))
    const notificationData: object = {__typename: typename, page}
    const scope = getNotificationScope(notificationData as getNotificationFacets_notification$data)
    expect(scope?.option?.name).toBe('<Untitled>')
    expect(boldTexts.at(-1)).toBe(scope?.option?.name)
  }
)

const removalFromPlatform = {
  evictor: {preferredName: 'Dana Lee', picture: 'dana.png'},
  organization: {name: 'Globex'},
  team: {name: 'Platform'}
}

const captureRemovalContent = (notificationIds: readonly string[]) => {
  mockFragmentData = removalFromPlatform
  const burst = {notificationIds, unreadIds: [], teamNames: notificationIds.map((id) => id)}
  return captureNotificationContent((render) => (
    <KickedOutContent notification={{} as never} burst={burst}>
      {render}
    </KickedOutContent>
  ))
}

test('a burst names how many teams and the organization', () => {
  const {content, messageText, boldTexts} = captureRemovalContent(['k1', 'k2', 'k3'])
  expect(messageText).toBe('Dana Lee removed you from 3 teams in Globex')
  expect(boldTexts).toEqual(['Dana Lee', '3 teams', 'Globex'])
  expect(content.place).toBe('Globex')
  expect(content.avatar).toEqual({kind: 'person', picture: 'dana.png'})
  expect(content.action).toBeNull()
})

test('a burst of one keeps the single sentence', () => {
  const {content, messageText, boldTexts} = captureRemovalContent(['k1'])
  expect(messageText).toBe('Dana Lee removed you from the Platform team')
  expect(boldTexts).toEqual(['Dana Lee', 'Platform'])
  expect(content.place).toBe('Platform')
})
