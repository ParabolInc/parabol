import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import pickerFragmentNode from '~/__generated__/NotificationContentPicker_notification.graphql'
import NotificationContentPicker from '../content/NotificationContentPicker'
import SHOWN_NOTIFICATION_TYPES from '../content/shownNotificationTypes'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => jest.fn()
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('../../../mutations/useAcceptTeamInvitationMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../mutations/useRequestToJoinDomainMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../utils/meetings/fromStageIdToUrl', () => ({
  __esModule: true,
  default: () => '/meet/meeting1/discuss/1'
}))
jest.mock('../useAnswerPageAccessRequest', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))

const meeting = {id: 'meeting1', name: 'Sprint 42 Retro', team: {name: 'C Team'}}
const person = {preferredName: 'Sam Kim', picture: null}

const contentFixtureByType: Record<string, {aliasName: string; content: object}> = {
  DISCUSSION_MENTIONED: {
    aliasName: 'DiscussionMentionedContent_notification',
    content: {
      author: null,
      meeting,
      discussion: {stage: {__typename: 'DiscussPhaseStage', id: 'd1'}}
    }
  },
  KICKED_OUT: {
    aliasName: 'KickedOutContent_notification',
    content: {evictor: person, organization: {name: 'Globex'}, team: {name: 'Platform'}}
  },
  MEETING_STAGE_TIME_LIMIT_END: {
    aliasName: 'MeetingStageTimeLimitEndContent_notification',
    content: {meeting}
  },
  PAGE_ACCESS_GRANTED: {
    aliasName: 'PageAccessGrantedContent_notification',
    content: {
      ownerName: 'Ana Lopez',
      ownerPicture: null,
      role: 'viewer',
      page: {
        id: 'page:7',
        title: 'Roadmap',
        isSyncedBlock: false,
        access: {viewer: 'viewer', public: null}
      }
    }
  },
  PAGE_ACCESS_REQUESTED: {
    aliasName: 'PageAccessRequestedContent_notification',
    content: {
      createdAt: '2026-12-04T07:00:00',
      name: 'Riley Chen',
      email: 'riley@acme.co',
      picture: null,
      role: 'viewer',
      page: {
        id: 'page:9',
        title: 'Q4 plan',
        isSyncedBlock: false,
        deletedAt: null,
        access: {viewer: 'owner', pendingRequests: [], users: []}
      }
    }
  },
  PAGE_MENTIONED: {
    aliasName: 'PageMentionedContent_notification',
    content: {
      mentionAuthor: {preferredName: 'Ana Lopez', picture: null},
      page: {
        id: 'page:7',
        title: 'Roadmap',
        isSyncedBlock: false,
        access: {viewer: 'viewer', public: null}
      }
    }
  },
  PAYMENT_REJECTED: {
    aliasName: 'PaymentRejectedContent_notification',
    content: {brand: 'Visa', last4: '4242', organization: {id: 'org1', name: 'Acme'}}
  },
  PROMOTE_TO_BILLING_LEADER: {
    aliasName: 'PromoteToBillingLeaderContent_notification',
    content: {organization: {id: 'org1', name: 'Acme', picture: null}}
  },
  PROMPT_TO_JOIN_ORG: {
    aliasName: 'PromptToJoinOrgContent_notification',
    content: {id: 'notification2', activeDomain: 'acme.co', domainJoinRequest: null}
  },
  REQUEST_TO_JOIN_ORG: {
    aliasName: 'RequestToJoinOrgContent_notification',
    content: {
      createdAt: '2026-12-05T06:00:00',
      name: null,
      email: 'kai@acme.co',
      picture: null,
      requestCreatedBy: 'user1',
      domainJoinRequestId: 'request1',
      domainJoinRequest: {
        id: 'request1',
        teams: [
          {
            id: 'team1',
            name: 'Platform',
            teamMembers: [{id: 'user2::team1', userId: 'user2', createdAt: '2026-01-05T09:00:00'}]
          }
        ]
      }
    }
  },
  RESPONSE_MENTIONED: {
    aliasName: 'ResponseMentionedContent_notification',
    content: {response: {id: 'response1', user: person}, meeting}
  },
  RESPONSE_REPLIED: {
    aliasName: 'ResponseRepliedContent_notification',
    content: {author: null, response: {id: 'response1'}, meeting}
  },
  TASK_INVOLVES: {
    aliasName: 'TaskInvolvesContent_notification',
    content: {
      involvement: 'ASSIGNEE',
      changeAuthor: {user: person},
      team: {id: 'team1', name: 'C Team'},
      task: null
    }
  },
  TEAM_ARCHIVED: {
    aliasName: 'TeamArchivedContent_notification',
    content: {archivor: null, team: {name: 'Growth'}}
  },
  TEAM_HEALTH_RESPONSE_DUE: {
    aliasName: 'TeamHealthResponseDueContent_notification',
    content: {meeting: {...meeting, scheduledEndTime: null}}
  },
  TEAM_INVITATION: {
    aliasName: 'TeamInvitationContent_notification',
    content: {
      id: 'notification1',
      invitation: {
        id: 'invitation1',
        token: 'token1',
        expiresAt: '2026-12-21T12:00:00',
        acceptedAt: null,
        inviter: person
      },
      team: {id: 'team1', name: 'Platform', isViewerOnTeam: false}
    }
  }
}

const countRenderedContents = (pickerData: object) => {
  const renderContent = jest.fn(() => null)
  const container = document.createElement('div')
  const root = createRoot(container)
  act(() =>
    root.render(
      <NotificationContentPicker notification={pickerData as never}>
        {renderContent}
      </NotificationContentPicker>
    )
  )
  act(() => root.unmount())
  return renderContent.mock.calls.length
}

test.each([...SHOWN_NOTIFICATION_TYPES])('the picker describes %s', (type) => {
  const contentFixture = contentFixtureByType[type]
  if (!contentFixture) throw new Error(`Add a picker fixture for ${type}`)
  const pickerData = {type, [contentFixture.aliasName]: contentFixture.content}
  expect(countRenderedContents(pickerData)).toBe(1)
})

test('lists the types the page can show', () => {
  expect([...SHOWN_NOTIFICATION_TYPES].sort()).toEqual([
    'DISCUSSION_MENTIONED',
    'KICKED_OUT',
    'MEETING_STAGE_TIME_LIMIT_END',
    'PAGE_ACCESS_GRANTED',
    'PAGE_ACCESS_REQUESTED',
    'PAGE_MENTIONED',
    'PAYMENT_REJECTED',
    'PROMOTE_TO_BILLING_LEADER',
    'PROMPT_TO_JOIN_ORG',
    'REQUEST_TO_JOIN_ORG',
    'RESPONSE_MENTIONED',
    'RESPONSE_REPLIED',
    'TASK_INVOLVES',
    'TEAM_ARCHIVED',
    'TEAM_HEALTH_RESPONSE_DUE',
    'TEAM_INVITATION'
  ])
})

test('every picker fixture is a shown type', () => {
  expect(Object.keys(contentFixtureByType).sort()).toEqual([...SHOWN_NOTIFICATION_TYPES].sort())
})

test('every picker branch has a fixture', () => {
  const branchAliasNames = pickerFragmentNode.selections.flatMap(
    ({kind, name}: {kind: string; name?: string}) =>
      kind === 'AliasedInlineFragmentSpread' && name ? [name] : []
  )
  const fixtureAliasNames = Object.values(contentFixtureByType).map(({aliasName}) => aliasName)
  expect(branchAliasNames.sort()).toEqual(fixtureAliasNames.sort())
})

test('the picker describes nothing for a type the page does not show', () => {
  expect(countRenderedContents({type: 'MENTIONED'})).toBe(0)
})

test('the picker hands a burst to the removal content', () => {
  const renderContent = jest.fn((_content: {place: string | null}) => null)
  const container = document.createElement('div')
  const root = createRoot(container)
  const pickerData = {
    type: 'KICKED_OUT',
    KickedOutContent_notification: contentFixtureByType.KICKED_OUT!.content
  }
  const burst = {notificationIds: ['k1', 'k2'], unreadIds: [], teamNames: ['Platform', 'Ops']}
  act(() =>
    root.render(
      <NotificationContentPicker notification={pickerData as never} burst={burst}>
        {renderContent}
      </NotificationContentPicker>
    )
  )
  act(() => root.unmount())
  expect(renderContent.mock.calls.map(([{place}]) => place)).toEqual(['Globex'])
})
