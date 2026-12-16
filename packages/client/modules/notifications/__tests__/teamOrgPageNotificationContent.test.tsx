import '../../../tiptap/extensions/__tests__/installHappyDom'
import ms from 'ms'
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import type {getNotificationFacets_notification$data} from '../../../__generated__/getNotificationFacets_notification.graphql'
import PAGE_ACCESS_REQUEST_DAYS from '../../../shared/pageAccessRequestDays'
import openRequestToJoinOrgReview from '../../../utils/openRequestToJoinOrgReview'
import GraphQLServerError, {type GraphQLErrorCode} from '../../../utils/relay/GraphQLServerError'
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
import recordSentJoinRequest from '../recordSentJoinRequest'
import {captureNotificationContent} from './captureNotificationContent'

let mockFragmentData: object
const mockNavigate = jest.fn()
const mockEmit = jest.fn()
const mockAtmosphere = {eventEmitter: {emit: mockEmit}}
const mockAcceptTeamInvitation = jest.fn()
const mockRequestToJoinDomain = jest.fn()
let mockIsAcceptingTeamInvitation = false
let mockIsRequestingToJoinDomain = false
const mockAnswerPageAccessRequest = jest.fn()
const mockUseAnswerPageAccessRequest = jest.fn()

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
jest.mock('../../../mutations/useAcceptTeamInvitationMutation', () => ({
  __esModule: true,
  default: () => [mockAcceptTeamInvitation, mockIsAcceptingTeamInvitation]
}))
jest.mock('../../../mutations/useRequestToJoinDomainMutation', () => ({
  __esModule: true,
  default: () => [mockRequestToJoinDomain, mockIsRequestingToJoinDomain]
}))
jest.mock('../recordSentJoinRequest', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../../../utils/openRequestToJoinOrgReview', () => ({
  __esModule: true,
  default: jest.fn()
}))
jest.mock('../useAnswerPageAccessRequest', () => ({
  __esModule: true,
  default: (...hookArgs: unknown[]) => {
    mockUseAnswerPageAccessRequest(...hookArgs)
    return [mockAnswerPageAccessRequest, false]
  }
}))

const frozenNow = new Date('2026-06-04T12:00:00').getTime()

beforeAll(() => {
  jest.spyOn(Date, 'now').mockReturnValue(frozenNow)
})

afterAll(() => {
  jest.restoreAllMocks()
})

beforeEach(() => {
  jest.clearAllMocks()
  mockIsAcceptingTeamInvitation = false
  mockIsRequestingToJoinDomain = false
})

const commenterAccess = {viewer: 'commenter', public: null}
const commenterRoadmap = {
  id: 'page:7',
  title: 'Roadmap',
  isSyncedBlock: false,
  access: commenterAccess
}

const rileyRequest = {
  reason: 'I’m drafting the Q4 budget',
  user: {id: 'user:riley', email: 'riley@acme.co'}
}
const pendingAccess = {viewer: 'owner', pendingRequests: [rileyRequest], users: []}
const rileyAsksForQ4Plan = {
  createdAt: '2026-06-04T07:00:00',
  name: 'Riley Chen',
  email: 'riley@acme.co',
  picture: 'riley.png',
  role: 'viewer',
  page: {
    id: 'page:9',
    title: 'Q4 plan',
    isSyncedBlock: false,
    deletedAt: null,
    access: pendingAccess
  }
}

const platformInvitation = {
  id: 'notification1',
  invitation: {
    id: 'invitation1',
    token: 'token1',
    expiresAt: '2026-06-21T12:00:00',
    acceptedAt: null,
    inviter: {preferredName: 'Ana Lopez', picture: 'ana.png'}
  },
  team: {id: 'team1', name: 'Platform', isViewerOnTeam: false}
}
const acmePrompt = {id: 'notification2', activeDomain: 'acme.co', domainJoinRequest: null}

const leadMember = {id: 'user:lead::team', userId: 'user:lead', createdAt: '2025-01-10T09:00:00'}
const makeRequesterMember = (createdAt: string) => ({
  id: 'user:kai::team',
  userId: 'user:kai',
  createdAt
})
const requesterJoinedAt = '2026-06-04T09:30:00'
const kaiJoinRequest = {
  createdAt: '2026-06-04T07:00:00',
  name: 'Kai Tanaka',
  email: 'kai@acme.co',
  picture: 'kai.png',
  requestCreatedBy: 'user:kai',
  domainJoinRequestId: 'request1',
  domainJoinRequest: {
    id: 'request1',
    teams: [
      {id: 'team:platform', name: 'Platform', teamMembers: [leadMember]},
      {id: 'team:c', name: 'C Team', teamMembers: [leadMember]}
    ]
  }
}
const platformTeamTheRequesterJoined = {
  id: 'team:platform',
  name: 'Platform',
  teamMembers: [leadMember, makeRequesterMember(requesterJoinedAt)]
}
const kaiAnsweredJoinRequest = {
  ...kaiJoinRequest,
  domainJoinRequest: {
    id: 'request1',
    teams: [
      platformTeamTheRequesterJoined,
      {
        id: 'team:growth',
        name: 'Growth',
        teamMembers: [leadMember, makeRequesterMember('2026-05-01T09:00:00')]
      },
      {
        id: 'team:c',
        name: 'C Team',
        teamMembers: [leadMember, makeRequesterMember(requesterJoinedAt)]
      }
    ]
  }
}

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
    platformInvitation,
    {
      messageText: 'Ana Lopez invited you to the Platform team',
      boldTexts: ['Ana Lopez', 'Platform'],
      place: 'Platform',
      action: {label: 'Accept invitation'},
      avatar: {kind: 'person', picture: 'ana.png'},
      resolvedLabel: undefined,
      resolvedSentence: undefined
    }
  ],
  [
    'a team invitation you joined',
    TeamInvitationContent,
    {
      ...platformInvitation,
      invitation: {...platformInvitation.invitation, acceptedAt: '2026-06-04T10:00:00'},
      team: {...platformInvitation.team, isViewerOnTeam: true}
    },
    {
      messageText: 'Ana Lopez invited you to the Platform team',
      place: 'Platform',
      resolvedLabel: 'Joined',
      resolvedSentence: 'You joined Platform'
    }
  ],
  [
    'an expired team invitation',
    TeamInvitationContent,
    {
      ...platformInvitation,
      invitation: {...platformInvitation.invitation, expiresAt: '2026-06-01T12:00:00'}
    },
    {
      messageText: 'Ana Lopez invited you to the Platform team',
      place: 'Platform',
      action: null,
      resolvedLabel: undefined,
      resolvedSentence: undefined
    }
  ],
  [
    'a team invitation you used',
    TeamInvitationContent,
    {
      ...platformInvitation,
      invitation: {...platformInvitation.invitation, acceptedAt: '2026-05-20T09:00:00'}
    },
    {
      messageText: 'Ana Lopez invited you to the Platform team',
      place: 'Platform',
      action: null,
      resolvedLabel: undefined,
      resolvedSentence: undefined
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
    acmePrompt,
    {
      messageText: 'Your teammates at acme.co use Parabol',
      boldTexts: ['acme.co'],
      place: null,
      action: {label: 'Request to join'},
      avatar: {kind: 'parabol'},
      resolvedLabel: undefined,
      resolvedSentence: undefined
    }
  ],
  [
    'a prompt you answered',
    PromptToJoinOrgContent,
    {...acmePrompt, domainJoinRequest: {id: 'request1'}},
    {
      messageText: 'Your teammates at acme.co use Parabol',
      place: null,
      resolvedLabel: 'Request sent',
      resolvedSentence: 'Request sent. A team lead at acme.co will review it.'
    }
  ],
  [
    'a join request without a name',
    RequestToJoinOrgContent,
    {...kaiJoinRequest, name: null, picture: null},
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
    kaiJoinRequest,
    {
      messageText: 'Kai Tanaka wants to join your organization',
      boldTexts: ['Kai Tanaka'],
      action: {label: 'Review kai@acme.co'},
      avatar: {kind: 'person', picture: 'kai.png'}
    }
  ],
  [
    'a join request',
    RequestToJoinOrgContent,
    kaiJoinRequest,
    {
      action: {label: 'Review kai@acme.co', shortLabel: 'Review'},
      resolvedLabel: undefined,
      resolvedSentence: undefined
    }
  ],
  [
    'a join request that is gone',
    RequestToJoinOrgContent,
    {...kaiJoinRequest, domainJoinRequest: null},
    {
      messageText: 'Kai Tanaka wants to join your organization',
      action: null,
      resolvedLabel: undefined,
      resolvedSentence: undefined
    }
  ],
  [
    'a join request with no team you lead',
    RequestToJoinOrgContent,
    {...kaiJoinRequest, domainJoinRequest: {id: 'request1', teams: []}},
    {action: null, resolvedLabel: undefined, resolvedSentence: undefined}
  ],
  [
    'a join request you answered',
    RequestToJoinOrgContent,
    kaiAnsweredJoinRequest,
    {
      messageText: 'Kai Tanaka wants to join your organization',
      action: null,
      resolvedLabel: 'Added to 2 teams',
      resolvedSentence: 'Kai Tanaka joined C Team and Platform'
    }
  ],
  [
    'a join request you answered with one team, from someone without a name',
    RequestToJoinOrgContent,
    {
      ...kaiAnsweredJoinRequest,
      name: null,
      domainJoinRequest: {id: 'request1', teams: [platformTeamTheRequesterJoined]}
    },
    {resolvedLabel: 'Added to 1 team', resolvedSentence: 'kai@acme.co joined Platform'}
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
    'access granted to a synced block without a title',
    PageAccessGrantedContent,
    {
      ownerName: 'Ana Lopez',
      ownerPicture: null,
      role: 'viewer',
      page: {...commenterRoadmap, title: '', isSyncedBlock: true}
    },
    {
      messageText: 'Ana Lopez invited you to view a synced block',
      boldTexts: ['Ana Lopez', 'view'],
      place: null
    }
  ],
  [
    'a request for access to a page',
    PageAccessRequestedContent,
    rileyAsksForQ4Plan,
    {
      messageText: 'Riley Chen requested to view Q4 plan',
      boldTexts: ['Riley Chen', 'view', 'Q4 plan'],
      place: 'Q4 plan',
      action: {label: 'Grant view'},
      avatar: {kind: 'person', picture: 'riley.png'}
    }
  ],
  [
    'a request for access from someone without a name',
    PageAccessRequestedContent,
    {...rileyAsksForQ4Plan, name: null, picture: null, role: 'editor'},
    {messageText: 'riley@acme.co requested to edit Q4 plan'}
  ],
  [
    'a request for access to a synced block with a title',
    PageAccessRequestedContent,
    {
      ...rileyAsksForQ4Plan,
      page: {...rileyAsksForQ4Plan.page, title: 'Escalation', isSyncedBlock: true}
    },
    {
      messageText: 'Riley Chen wants to view the synced block Escalation',
      boldTexts: ['Riley Chen', 'Escalation'],
      place: 'Escalation',
      action: {label: 'Grant view'}
    }
  ],
  [
    'a request for access to a synced block without a title',
    PageAccessRequestedContent,
    {...rileyAsksForQ4Plan, page: {...rileyAsksForQ4Plan.page, title: '', isSyncedBlock: true}},
    {
      messageText: 'Riley Chen wants to view a synced block',
      boldTexts: ['Riley Chen'],
      place: null,
      action: {label: 'Grant view'}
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

const captureRequestContent = (requestChanges: object, pageChanges: object) => {
  mockFragmentData = {
    ...rileyAsksForQ4Plan,
    ...requestChanges,
    page: {...rileyAsksForQ4Plan.page, ...pageChanges}
  }
  return captureNotificationContent((render) => (
    <PageAccessRequestedContent notification={{} as never}>{render}</PageAccessRequestedContent>
  )).content
}

test('a pending request offers Grant view, in the row and the pane', () => {
  const content = captureRequestContent({}, {})
  expect(content.action).toEqual({label: 'Grant view', onAct: expect.any(Function)})
  expect(content.resolvedLabel).toBeUndefined()
  expect(mockUseAnswerPageAccessRequest).toHaveBeenCalledWith('page:9', 'user:riley')
  const onRefused = jest.fn()
  getOnAct(content)(onRefused)
  expect(mockAnswerPageAccessRequest).toHaveBeenCalledWith('viewer', onRefused)
})

test.each([
  ['Granted view', 'viewer', {}, 'Riley Chen can now view Q4 plan'],
  ['Granted edit', 'editor', {}, 'Riley Chen can now edit Q4 plan'],
  [
    'Granted view',
    'viewer',
    {title: '', isSyncedBlock: true},
    'Riley Chen can now view a synced block'
  ]
])(
  'once granted, the row says %s and the pane names who can now view what',
  (grantedLabel, role, pageChanges, grantedSentence) => {
    const grantedAccess = {
      viewer: 'owner',
      pendingRequests: [],
      users: [{role, user: {email: 'riley@acme.co'}}]
    }
    const content = captureRequestContent({}, {...pageChanges, access: grantedAccess})
    expect(content.action).toBeNull()
    expect(content.resolvedLabel).toBe(grantedLabel)
    expect(content.resolvedSentence).toBe(grantedSentence)
  }
)

test('a requester given edit through the parent Page reads Granted edit, with no Grant view', () => {
  const sharedThroughParentAccess = {
    ...pendingAccess,
    users: [{role: 'editor', user: {email: 'riley@acme.co'}}]
  }
  const content = captureRequestContent({}, {access: sharedThroughParentAccess})
  expect(content.action).toBeNull()
  expect(content.resolvedLabel).toBe('Granted edit')
  expect(content.resolvedSentence).toBe('Riley Chen can now edit Q4 plan')
  expect(mockUseAnswerPageAccessRequest).toHaveBeenCalledWith('page:9', null)
})

test('once denied, it says This request was handled', () => {
  const content = captureRequestContent({}, {access: {...pendingAccess, pendingRequests: []}})
  expect(content.action).toBeNull()
  expect(content.resolvedLabel).toBe('This request was handled')
  expect(content.resolvedSentence).toBeUndefined()
})

const expiredCreatedAt = new Date(
  frozenNow - (PAGE_ACCESS_REQUEST_DAYS + 1) * ms('1d')
).toISOString()

test.each([
  [
    'nobody answered in time',
    {createdAt: expiredCreatedAt},
    {access: {...pendingAccess, pendingRequests: []}}
  ],
  [
    'the viewer is no longer an owner',
    {},
    {access: {viewer: 'editor', pendingRequests: [], users: []}}
  ],
  ['the Page is in the trash', {}, {deletedAt: '2026-06-04T09:00:00'}]
])(
  "a request it can't answer offers nothing and claims nothing (%s)",
  (_caseName, requestChanges, pageChanges) => {
    const content = captureRequestContent(requestChanges, pageChanges)
    expect(content.action).toBeNull()
    expect(content.resolvedLabel).toBeUndefined()
    expect(content.resolvedSentence).toBeUndefined()
    expect(mockUseAnswerPageAccessRequest).toHaveBeenCalledWith('page:9', null)
  }
)

const captureInvitationContent = (invitationFixture: object) => {
  mockFragmentData = invitationFixture
  return captureNotificationContent((render) => (
    <TeamInvitationContent notification={{} as never}>{render}</TeamInvitationContent>
  )).content
}

const capturePromptContent = (promptFixture: object) => {
  mockFragmentData = promptFixture
  return captureNotificationContent((render) => (
    <PromptToJoinOrgContent notification={{} as never}>{render}</PromptToJoinOrgContent>
  )).content
}

const createServerRefusal = (message: string, code: GraphQLErrorCode) =>
  new GraphQLServerError([{name: 'GraphQLError', message, extensions: {code}}])

test('accepting an invitation joins in place', () => {
  const content = captureInvitationContent(platformInvitation)
  getOnAct(content)(jest.fn())
  expect(mockAcceptTeamInvitation).toHaveBeenCalledTimes(1)
  expect(mockAcceptTeamInvitation).toHaveBeenCalledWith({
    variables: {notificationId: 'notification1', invitationToken: 'token1'},
    onError: expect.any(Function)
  })
  expect(mockNavigate).not.toHaveBeenCalled()
  expect(mockEmit).not.toHaveBeenCalled()
})

test('accepts once while an accept is in flight', () => {
  mockIsAcceptingTeamInvitation = true
  const content = captureInvitationContent(platformInvitation)
  getOnAct(content)(jest.fn())
  expect(mockAcceptTeamInvitation).not.toHaveBeenCalled()
})

test('unlocks Accept when the server refuses', () => {
  const content = captureInvitationContent(platformInvitation)
  const onRefused = jest.fn()
  getOnAct(content)(onRefused)
  const [{onError}] = mockAcceptTeamInvitation.mock.calls[0]
  onError(createServerRefusal('The invitation has expired', 'CONFLICT'))
  expect(onRefused).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    autoDismiss: 0,
    key: 'acceptTeamInvitation:The invitation has expired',
    message: 'The invitation has expired',
    action: undefined
  })
})

test('asking to join records the sent request', () => {
  const content = capturePromptContent(acmePrompt)
  getOnAct(content)(jest.fn())
  expect(mockRequestToJoinDomain).toHaveBeenCalledTimes(1)
  expect(mockRequestToJoinDomain).toHaveBeenCalledWith({
    variables: {},
    updater: expect.any(Function),
    onError: expect.any(Function)
  })
  const [{updater}] = mockRequestToJoinDomain.mock.calls[0]
  const storeProxy = {}
  updater(storeProxy)
  expect(recordSentJoinRequest).toHaveBeenCalledTimes(1)
  expect(recordSentJoinRequest).toHaveBeenCalledWith(storeProxy, 'notification2')
  expect(mockEmit).not.toHaveBeenCalled()
})

test('asks once while a request is in flight', () => {
  mockIsRequestingToJoinDomain = true
  const content = capturePromptContent(acmePrompt)
  getOnAct(content)(jest.fn())
  expect(mockRequestToJoinDomain).not.toHaveBeenCalled()
})

test('unlocks Request to join when the server refuses', () => {
  const content = capturePromptContent(acmePrompt)
  const onRefused = jest.fn()
  getOnAct(content)(onRefused)
  const [{onError}] = mockRequestToJoinDomain.mock.calls[0]
  onError(createServerRefusal('No relevant organizations in the domain were found', 'NOT_FOUND'))
  expect(onRefused).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'requestToJoinDomainError',
    message: 'No relevant organizations in the domain were found',
    autoDismiss: 5
  })
  expect(recordSentJoinRequest).not.toHaveBeenCalled()
})

test('reads as expired once the clock passes expiresAt', () => {
  mockFragmentData = platformInvitation
  const renderedContents: NotificationContent[] = []
  const renderInvitation = () => (
    <TeamInvitationContent notification={{} as never}>
      {(content) => {
        renderedContents.push(content)
        return null
      }}
    </TeamInvitationContent>
  )
  const root = createRoot(document.createElement('div'))
  const dateNowSpy = jest.spyOn(Date, 'now')
  try {
    act(() => root.render(renderInvitation()))
    expect(renderedContents.at(-1)?.action).toMatchObject({label: 'Accept invitation'})
    dateNowSpy.mockReturnValue(new Date('2026-06-21T12:01:00').getTime())
    act(() => root.render(renderInvitation()))
    expect(renderedContents.at(-1)?.action).toBeNull()
    expect(renderedContents.at(-1)?.resolvedLabel).toBeUndefined()
  } finally {
    act(() => root.unmount())
    dateNowSpy.mockReturnValue(frozenNow)
  }
})

test('reviewing a join request opens the masked review', () => {
  mockFragmentData = {...kaiJoinRequest, name: null, picture: null}
  const {content} = captureNotificationContent((render) => (
    <RequestToJoinOrgContent notification={{} as never}>{render}</RequestToJoinOrgContent>
  ))
  getOnAct(content)(jest.fn())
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
    const page = {...rileyAsksForQ4Plan.page, title, access: {...commenterAccess, ...pendingAccess}}
    mockFragmentData = {...rileyAsksForQ4Plan, ownerName: 'Ana Lopez', page}
    const {boldTexts} = captureNotificationContent((render) => (
      <ContentComponent notification={{} as never}>{render}</ContentComponent>
    ))
    const notificationData: object = {__typename: typename, page}
    const scope = getNotificationScope(notificationData as getNotificationFacets_notification$data)
    expect(scope?.option?.name).toBe('<Untitled>')
    expect(boldTexts.at(-1)).toBe(scope?.option?.name)
  }
)

test.each([
  [
    'access granted',
    'NotifyPageAccessGranted',
    PageAccessGrantedContent,
    'Ana Lopez invited you to view a synced block'
  ],
  [
    'an access request',
    'NotifyPageAccessRequested',
    PageAccessRequestedContent,
    'Riley Chen wants to view a synced block'
  ]
])(
  '%s names an untitled synced block in its sentence, and the Page filter calls it Synced block',
  (_caseName, typename, ContentComponent, expectedMessage) => {
    const page = {
      ...rileyAsksForQ4Plan.page,
      title: '',
      isSyncedBlock: true,
      access: {...commenterAccess, ...pendingAccess}
    }
    mockFragmentData = {...rileyAsksForQ4Plan, ownerName: 'Ana Lopez', page}
    const {messageText} = captureNotificationContent((render) => (
      <ContentComponent notification={{} as never}>{render}</ContentComponent>
    ))
    const notificationData: object = {__typename: typename, page}
    const scope = getNotificationScope(notificationData as getNotificationFacets_notification$data)
    expect(messageText).toBe(expectedMessage)
    expect(scope?.option?.name).toBe('Synced block')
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
