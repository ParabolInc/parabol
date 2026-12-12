import ms from 'ms'
import DomainJoinRequestId from 'parabol-client/shared/gqlIds/DomainJoinRequestId'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import {toCreditCard} from '../postgres/helpers/toCreditCard'
import resolveSupportRule from '../support/__tests__/resolveSupportRule'
import {getTestEmail, sendPublic, signUp, signUpWithEmail} from './common'
import {createPersonalAccessToken} from './mcpClient'
import {
  ADD_TEAM,
  ARCHIVE_TEAM,
  type Auth,
  addMentionComment,
  askToJoinDomain,
  domainJoinRequestRowOf,
  expireDomainJoinRequest,
  impersonationTokenFor,
  insertDomainJoinRequest,
  insertNotifications,
  JOIN_MEETING,
  joinNewTeam,
  LIMITED_TOKEN_ERROR,
  mentionsOf,
  notificationIdOf,
  paragraphWithMentions,
  queryDomainJoinRequest,
  SECRET_TEXT,
  send,
  setUpDomainJoin,
  setUpMention,
  setUpMentionTeam,
  shareTeamPromptAnswer,
  startTeamPrompt,
  tokenFor
} from './notificationFixtures'

afterAll(() => getKysely().destroy())

const PANE_FIELDS = `
  query NotificationPaneFields($id: ID!) {
    viewer {
      notification(id: $id) {
        id
        ... on NotifyPaymentRejected { brand last4 }
        ... on NotifyKickedOut { organization { id name } }
        ... on NotifyTeamArchived { completedMeetingsCount team { id isArchived } }
        ... on NotifyPromptToJoinOrg { activeDomain domainJoinRequest { id domain } }
        ... on NotifyRequestToJoinOrg { domainJoinRequest { id } }
      }
    }
  }
`
const INVITATION_PANE_FIELDS = `
  query InvitationPaneFields($id: ID!) {
    viewer {
      notification(id: $id) {
        id
        createdAt
        type
        ... on NotificationTeamInvitation {
          invitation {
            id
            token
            expiresAt
            acceptedAt
            inviter { preferredName picture email }
          }
          team { id name orgId isViewerOnTeam }
        }
      }
    }
  }
`
const REQUEST_PANE_FIELDS = `
  query RequestPaneFields($id: ID!) {
    viewer {
      notification(id: $id) {
        id
        createdAt
        type
        ... on NotifyRequestToJoinOrg {
          name
          email
          picture
          requestCreatedBy
          domainJoinRequestId
          domainJoinRequest {
            id
            teams {
              id
              name
              teamMembers(sortBy: "preferredName") { id userId createdAt }
            }
          }
        }
      }
    }
  }
`
const COMMENT_FIELDS = `
  id
  threadParentId
  isActive
  content
  isViewerComment
  updatedAt
  createdByUser { id preferredName picture }
  reactjis { id count isViewerReactji users { id preferredName } }
`
const THREAD_NODE_FIELDS = `
  id
  threadSortOrder
  threadParentId
  __typename
  ... on Comment {
    content
    isActive
    isViewerComment
    updatedAt
    createdByUser { id preferredName picture }
    reactjis { id isViewerReactji }
  }
  replies { id threadSortOrder }
`
const responseMeetingFields = (threadNodeFields: string) => `
  id
  name
  meetingType
  endedAt
  viewerMeetingMember { id }
  team { name }
  prompts { id question groupColor }
  phases {
    ... on TeamPromptResponsesPhase {
      stages {
        id
        meetingId
        teamId
        teamMember { userId user { id preferredName picture } }
        responses {
          id
          promptId
          content
          sharedAt
          updatedAt
          reactjis { id count isViewerReactji users { id preferredName } }
        }
        discussion {
          id
          meetingId
          team { id }
          thread(first: 1000) { edges { node { ${threadNodeFields} } } }
        }
      }
    }
  }
`
const MENTION_PANE_FIELDS = `
  query MentionPaneFields($id: ID!) {
    viewer {
      notification(id: $id) {
        id
        createdAt
        type
        ... on NotifyDiscussionMentioned {
          author { preferredName picture }
          comment { ${COMMENT_FIELDS} }
          meeting {
            id
            name
            meetingType
            locked
            createdAt
            endedAt
            scheduledEndTime
            facilitatorStageId
            viewerMeetingMember { id }
            phases { phaseType stages { id isComplete isNavigable } }
            team { id name orgId teamMembersCount }
            meetingMembers {
              id
              isConnectedAt
              user { id picture preferredName }
              ... on TeamHealthMeetingMember { isSpectating }
            }
            meetingSeries {
              id
              title
              recurrenceRule
              cancelledAt
              nextMeetingDate
              groupId
              groupSeries { id }
              owner { id preferredName picture }
            }
            ... on TeamPromptMeeting { responseCount responses { id userId sharedAt } }
            ... on TeamHealthMeeting { isViewerComplete respondentCount }
          }
          discussion {
            stage { __typename id ... on RetroDiscussStage { reflectionGroup { title } } }
            thread(first: 1000) { edges { node { ${THREAD_NODE_FIELDS} } } }
          }
        }
      }
    }
  }
`
const RESPONSE_MENTION_PANE_FIELDS = `
  query ResponseMentionPaneFields($id: ID!) {
    viewer {
      id
      picture
      preferredName
      notification(id: $id) {
        id
        createdAt
        type
        ... on NotifyResponseMentioned {
          response {
            id
            userId
            user { preferredName picture }
          }
          meeting {
            ${responseMeetingFields(`
              id
              threadSortOrder
              createdByUser { id picture preferredName }
              replies { threadSortOrder }
            `)}
          }
        }
      }
    }
  }
`
const RESPONSE_REPLY_PANE_FIELDS = `
  query ResponseReplyPaneFields($id: ID!) {
    viewer {
      id
      picture
      preferredName
      notification(id: $id) {
        id
        createdAt
        type
        ... on NotifyResponseReplied {
          author { preferredName picture }
          comment { ${COMMENT_FIELDS} }
          response { id }
          meeting {
            ${responseMeetingFields(`
              ${THREAD_NODE_FIELDS}
              createdByUser { id picture preferredName }
            `)}
          }
        }
      }
    }
  }
`
interface PaneStage {
  teamMember: {userId: string}
  responses: {id: string; sharedAt: string | null}[]
  discussion: {thread: {edges: {node: {id: string}}[]}}
}
const stageOfUser = (phases: {stages?: PaneStage[]}[], userId: string) =>
  phases.flatMap(({stages}) => stages ?? []).find(({teamMember}) => teamMember.userId === userId)!

const BILLING_PANE_FIELDS = `
  query BillingPaneFields($id: ID!) {
    viewer {
      notification(id: $id) {
        id
        ... on NotifyPromoteToOrgLeader {
          organization {
            id
            name
            picture
            viewerOrganizationUser {
              organization {
                name
                tier
                billingTier
                periodEnd
                isBillingLeader
                allTeamsCount
                orgUserCount { activeUserCount inactiveUserCount }
              }
            }
          }
        }
        ... on NotifyPaymentRejected {
          brand
          last4
          organization {
            id
            name
            viewerOrganizationUser {
              organization {
                isBillingLeader
                billingTier
                creditCard { brand expiry last4 }
              }
            }
          }
        }
      }
    }
  }
`
const ORGANIZATION_PLAN_OF_PROMOTION = `
  query OrganizationPlanOfPromotion($id: ID!) {
    viewer {
      notification(id: $id) {
        ... on NotifyPromoteToOrgLeader { organization { tier } }
      }
    }
  }
`
const PAYMENT_BRAND = `
  query PaymentBrand($id: ID!) {
    viewer {
      notification(id: $id) {
        ... on NotifyPaymentRejected { brand }
      }
    }
  }
`
const REMOVE_ORG_USERS = `mutation RemoveOrgUsers($orgId: ID!, $userIds: [ID!]!) { removeOrgUsers(orgId: $orgId, userIds: $userIds) { __typename } }`

const RECIPIENT_ONLY_FIELDS: [typeName: string, fieldName: string][] = [
  ['NotifyPaymentRejected', 'brand'],
  ['NotifyPaymentRejected', 'last4'],
  ['NotifyKickedOut', 'organization'],
  ['NotifyTeamArchived', 'completedMeetingsCount'],
  ['NotifyPromptToJoinOrg', 'domainJoinRequest'],
  ['NotifyRequestToJoinOrg', 'domainJoinRequest']
]
const GRANTS_LIMITED_TO_ONE_TEAM = {
  grantedOrgIds: [],
  grantedTeamIds: ['paneTeam'],
  grantedPageIds: null
}

const paneFieldsOf = async (id: string, auth: Auth) =>
  (await send(PANE_FIELDS, {id}, auth)).viewer.notification

const markMeetingEnded = (meetingId: string) =>
  getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: new Date()})
    .where('id', '=', meetingId)
    .execute()

test('a payment rejection names the card the way the billing page does', async () => {
  const viewer = await signUp()
  const [zeroLedCardId, fullCardId] = await insertNotifications(viewer.userId, [
    {type: 'PAYMENT_REJECTED', orgId: viewer.orgId, brand: 'mastercard', last4: 42},
    {type: 'PAYMENT_REJECTED', orgId: viewer.orgId, brand: 'Visa', last4: 4242}
  ])

  expect(await paneFieldsOf(zeroLedCardId!, {cookie: viewer.cookie})).toEqual({
    id: zeroLedCardId,
    brand: 'Mastercard',
    last4: '0042'
  })
  expect(await paneFieldsOf(fullCardId!, {cookie: viewer.cookie})).toEqual({
    id: fullCardId,
    brand: 'Visa',
    last4: '4242'
  })
})

test('a rejected card needs the orgs scope for an access token, and none for an impersonation token', async () => {
  const viewer = await signUp()
  const [rejectedId] = await insertNotifications(viewer.userId, [
    {type: 'PAYMENT_REJECTED', orgId: viewer.orgId, brand: 'visa', last4: 4242}
  ])
  const usersOnlyToken = await createPersonalAccessToken(['USERS_READ'], {cookie: viewer.cookie})

  const usersOnlyResult = await sendPublic({
    query: PAYMENT_BRAND,
    variables: {id: rejectedId},
    bearerToken: usersOnlyToken
  })

  expect(usersOnlyResult.errors?.[0]).toMatchObject({
    message: 'Access token is missing required scope: orgs:read',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(
    await paneFieldsOf(rejectedId!, {bearerToken: await impersonationTokenFor(viewer.userId)})
  ).toEqual({id: rejectedId, brand: 'Visa', last4: '4242'})
})

test('a removal notice still names the organization after the person leaves it', async () => {
  const owner = await signUp()
  const {teammate} = await joinNewTeam(owner, await signUp())
  await send(
    REMOVE_ORG_USERS,
    {orgId: owner.orgId, userIds: [teammate.userId]},
    {cookie: owner.cookie}
  )
  const {name: orgName} = await getKysely()
    .selectFrom('Organization')
    .select('name')
    .where('id', '=', owner.orgId)
    .executeTakeFirstOrThrow()
  const kickedOutId = await notificationIdOf(teammate.userId, 'KICKED_OUT')
  const formerMemberAuth = {bearerToken: await tokenFor(teammate.userId)}

  expect((await paneFieldsOf(kickedOutId, formerMemberAuth)).organization).toEqual({
    id: owner.orgId,
    name: orgName
  })
})

test('a billing notice reads the organization only through the viewer’s membership, so leaving it never blanks the notice', async () => {
  const owner = await signUp()
  const {teammate} = await joinNewTeam(owner, await signUp())
  const [promotionId, rejectionId] = await insertNotifications(teammate.userId, [
    {type: 'PROMOTE_TO_BILLING_LEADER', orgId: owner.orgId},
    {type: 'PAYMENT_REJECTED', orgId: owner.orgId, brand: 'visa', last4: 4242}
  ])
  const billingPaneOf = async (id: string) => {
    const result = await sendPublic({
      query: BILLING_PANE_FIELDS,
      variables: {id},
      bearerToken: await tokenFor(teammate.userId)
    })
    expect(result.errors).toBeUndefined()
    return result.data.viewer.notification
  }
  const {name: orgName} = await getKysely()
    .selectFrom('Organization')
    .select('name')
    .where('id', '=', owner.orgId)
    .executeTakeFirstOrThrow()

  expect((await billingPaneOf(promotionId!)).organization).toEqual({
    id: owner.orgId,
    name: orgName,
    picture: null,
    viewerOrganizationUser: {
      organization: {
        name: orgName,
        tier: 'starter',
        billingTier: 'starter',
        periodEnd: null,
        isBillingLeader: false,
        allTeamsCount: expect.any(Number),
        orgUserCount: {activeUserCount: 2, inactiveUserCount: 0}
      }
    }
  })
  expect((await billingPaneOf(rejectionId!)).organization.viewerOrganizationUser).toEqual({
    organization: {isBillingLeader: false, billingTier: 'starter', creditCard: null}
  })
  await getKysely()
    .updateTable('Organization')
    .set({creditCard: toCreditCard({brand: 'Visa', expiry: '12/27', last4: 4242})})
    .where('id', '=', owner.orgId)
    .execute()
  expect(
    (await billingPaneOf(rejectionId!)).organization.viewerOrganizationUser.organization.creditCard
  ).toEqual({brand: 'Visa', expiry: '12/27', last4: '4242'})

  await send(
    REMOVE_ORG_USERS,
    {orgId: owner.orgId, userIds: [teammate.userId]},
    {cookie: owner.cookie}
  )

  expect((await billingPaneOf(promotionId!)).organization).toEqual({
    id: owner.orgId,
    name: orgName,
    picture: null,
    viewerOrganizationUser: null
  })
  expect(await billingPaneOf(rejectionId!)).toEqual({
    id: rejectionId,
    brand: 'Visa',
    last4: '4242',
    organization: {id: owner.orgId, name: orgName, viewerOrganizationUser: null}
  })
  const planAfterLeaving = await sendPublic({
    query: ORGANIZATION_PLAN_OF_PROMOTION,
    variables: {id: promotionId},
    bearerToken: await tokenFor(teammate.userId)
  })
  expect(planAfterLeaving.data.viewer.notification).toBeNull()
  expect(planAfterLeaving.errors?.[0]).toMatchObject({
    path: ['viewer', 'notification', 'organization', 'tier'],
    extensions: {code: 'FORBIDDEN'}
  })
})

test("an archived team's notice counts only that team's ended activities", async () => {
  const owner = await signUp()
  const {teamId, teammate} = await joinNewTeam(owner, await signUp())
  const openMeetingId = await startTeamPrompt({...teammate, teamId})
  const otherTeamMeetingId = await startTeamPrompt(owner)
  await markMeetingEnded(otherTeamMeetingId)
  await send(ARCHIVE_TEAM, {teamId}, {cookie: owner.cookie})
  const archivedId = await notificationIdOf(teammate.userId, 'TEAM_ARCHIVED')

  const beforeEndPaneFields = await paneFieldsOf(archivedId, {cookie: teammate.cookie})
  await markMeetingEnded(openMeetingId)
  const afterEndPaneFields = await paneFieldsOf(archivedId, {cookie: teammate.cookie})

  expect(beforeEndPaneFields).toEqual({
    id: archivedId,
    completedMeetingsCount: 0,
    team: {id: teamId, isArchived: true}
  })
  expect(afterEndPaneFields.completedMeetingsCount).toBe(1)
})

test('an invitee outside the org reads every field the invitation pane shows', async () => {
  const [owner, invitee] = await Promise.all([signUp(), signUp()])
  const teamName = `Team ${generateUID()}`
  const {addTeam} = await send(
    ADD_TEAM,
    {newTeam: {name: teamName, orgId: owner.orgId, isPublic: false}, invitees: [invitee.email]},
    {cookie: owner.cookie}
  )
  const invitationId = await notificationIdOf(invitee.userId, 'TEAM_INVITATION')

  const {notification} = (
    await send(INVITATION_PANE_FIELDS, {id: invitationId}, {cookie: invitee.cookie})
  ).viewer

  expect(notification).toMatchObject({
    id: invitationId,
    type: 'TEAM_INVITATION',
    invitation: {acceptedAt: null, inviter: {email: owner.email}},
    team: {id: addTeam.team.id, name: teamName, orgId: owner.orgId, isViewerOnTeam: false}
  })
  const inviteeMembership = await getKysely()
    .selectFrom('OrganizationUser')
    .select('id')
    .where('orgId', '=', owner.orgId)
    .where('userId', '=', invitee.userId)
    .executeTakeFirst()
  expect(inviteeMembership).toBeUndefined()
})

test('a mentioned teammate who never joined the meeting reads every field the mention pane shows', async () => {
  const {owner, member, meetingId} = await setUpMention()
  const mentionId = await notificationIdOf(member.userId, 'DISCUSSION_MENTIONED')

  const mentionPaneResult = await sendPublic({
    query: MENTION_PANE_FIELDS,
    variables: {id: mentionId},
    bearerToken: await tokenFor(member.userId)
  })

  expect(mentionPaneResult.errors).toBeUndefined()
  const {notification} = mentionPaneResult.data.viewer
  expect(notification).toMatchObject({
    id: mentionId,
    type: 'DISCUSSION_MENTIONED',
    comment: {isActive: true, createdByUser: {id: owner.userId}},
    meeting: {id: meetingId, meetingType: 'teamPrompt', viewerMeetingMember: null}
  })
  const threadNodes = notification.discussion.thread.edges.map(
    ({node}: {node: {id: string; content: string; createdByUser: {id: string}}}) => node
  )
  expect(threadNodes).toContainEqual(
    expect.objectContaining({
      id: notification.comment.id,
      content: expect.stringContaining(SECRET_TEXT),
      createdByUser: expect.objectContaining({id: owner.userId})
    })
  )
})

test("a mentioned teammate who hasn't joined the stand-up reads every field the response pane shows", async () => {
  const {owner, member, meetingId, discussionId} = await setUpMentionTeam()
  const responseId = await shareTeamPromptAnswer(
    owner,
    meetingId,
    paragraphWithMentions('Shipped the parser with ', mentionsOf([member]))
  )
  const mentionId = await notificationIdOf(member.userId, 'RESPONSE_MENTIONED')
  await addMentionComment(owner, discussionId, [])

  const responsePaneResult = await sendPublic({
    query: RESPONSE_MENTION_PANE_FIELDS,
    variables: {id: mentionId},
    bearerToken: await tokenFor(member.userId)
  })

  expect(responsePaneResult.errors).toBeUndefined()
  const {viewer} = responsePaneResult.data
  const {notification} = viewer
  expect(viewer.id).toBe(member.userId)
  expect(notification).toMatchObject({
    id: mentionId,
    type: 'RESPONSE_MENTIONED',
    response: {id: responseId, userId: owner.userId},
    meeting: {id: meetingId, meetingType: 'teamPrompt', endedAt: null, viewerMeetingMember: null}
  })
  const ownerStage = stageOfUser(notification.meeting.phases, owner.userId)
  expect(ownerStage.responses).toEqual([
    expect.objectContaining({id: responseId, sharedAt: expect.any(String)})
  ])
  expect(ownerStage.discussion.thread.edges).toEqual([
    {
      node: expect.objectContaining({
        id: expect.any(String),
        createdByUser: expect.objectContaining({id: owner.userId}),
        replies: []
      })
    }
  ])
})

test('the author of an answer reads every field the reply pane shows', async () => {
  const {owner, member, meetingId, discussionId} = await setUpMentionTeam()
  const responseId = await shareTeamPromptAnswer(
    owner,
    meetingId,
    paragraphWithMentions('Shipped the parser', [])
  )
  await send(JOIN_MEETING, {meetingId}, {cookie: member.cookie})
  await addMentionComment(member, discussionId, [])
  const replyId = await notificationIdOf(owner.userId, 'RESPONSE_REPLIED')

  const replyPaneResult = await sendPublic({
    query: RESPONSE_REPLY_PANE_FIELDS,
    variables: {id: replyId},
    bearerToken: await tokenFor(owner.userId)
  })

  expect(replyPaneResult.errors).toBeUndefined()
  const {viewer} = replyPaneResult.data
  const {notification} = viewer
  expect(viewer.id).toBe(owner.userId)
  expect(notification).toMatchObject({
    id: replyId,
    type: 'RESPONSE_REPLIED',
    comment: {isActive: true, createdByUser: {id: member.userId}},
    response: {id: responseId},
    meeting: {
      id: meetingId,
      meetingType: 'teamPrompt',
      endedAt: null,
      viewerMeetingMember: {id: expect.any(String)}
    }
  })
  const ownerStage = stageOfUser(notification.meeting.phases, owner.userId)
  expect(ownerStage.responses).toEqual([
    expect.objectContaining({id: responseId, sharedAt: expect.any(String)})
  ])
  expect(ownerStage.discussion.thread.edges).toEqual([
    {
      node: expect.objectContaining({
        id: notification.comment.id,
        content: expect.stringContaining(SECRET_TEXT),
        createdByUser: expect.objectContaining({id: member.userId}),
        replies: []
      })
    }
  ])
})

test("a prompt to join shows the person's own request only while it is live", async () => {
  const {domain, requester} = await setUpDomainJoin()
  const otherRequester = await signUpWithEmail(getTestEmail(domain))
  const otherDomain = `0.${domain}`
  const promptId = await notificationIdOf(requester.userId, 'PROMPT_TO_JOIN_ORG')
  const requesterAuth = {cookie: requester.cookie}
  await insertDomainJoinRequest(requester.userId, otherDomain, new Date(Date.now() + ms('30d')))

  expect((await paneFieldsOf(promptId, requesterAuth)).domainJoinRequest).toBeNull()
  await askToJoinDomain(otherRequester)
  expect((await paneFieldsOf(promptId, requesterAuth)).domainJoinRequest).toBeNull()
  await askToJoinDomain(requester)
  const {id: requestDbId} = await domainJoinRequestRowOf(requester.userId, domain)
  const liveRequest = {id: DomainJoinRequestId.join(requestDbId), domain}
  expect(await paneFieldsOf(promptId, requesterAuth)).toEqual({
    id: promptId,
    activeDomain: domain,
    domainJoinRequest: liveRequest
  })
  await expireDomainJoinRequest(requester.userId, domain)
  expect((await paneFieldsOf(promptId, requesterAuth)).domainJoinRequest).toBeNull()
  await askToJoinDomain(requester)
  expect((await paneFieldsOf(promptId, requesterAuth)).domainJoinRequest).toEqual(liveRequest)
})

test("a join request shows its lead the request and only their own teams while it is live, whatever the lead's email domain", async () => {
  const {domain, lead, requester} = await setUpDomainJoin()
  const otherLead = await signUp()
  const otherLeadTeamId = generateUID()
  const pg = getKysely()
  await pg
    .insertInto('OrganizationUser')
    .values({id: generateUID(), orgId: lead.orgId, userId: otherLead.userId})
    .execute()
  await pg
    .insertInto('Team')
    .values({id: otherLeadTeamId, name: `Team ${generateUID()}`, orgId: lead.orgId})
    .execute()
  await pg
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(otherLeadTeamId, otherLead.userId),
      teamId: otherLeadTeamId,
      userId: otherLead.userId,
      isLead: true
    })
    .execute()
  await askToJoinDomain(requester)
  const requestNotificationId = await notificationIdOf(lead.userId, 'REQUEST_TO_JOIN_ORG')
  const {id: requestDbId} = await domainJoinRequestRowOf(requester.userId, domain)
  const requestId = DomainJoinRequestId.join(requestDbId)
  const leadAuth = {cookie: lead.cookie}
  const requestPaneFieldsOf = async () =>
    (await send(REQUEST_PANE_FIELDS, {id: requestNotificationId}, leadAuth)).viewer.notification
  const liveRequestPaneFields = {
    id: requestNotificationId,
    createdAt: expect.any(String),
    type: 'REQUEST_TO_JOIN_ORG',
    name: expect.any(String),
    email: requester.email,
    picture: expect.any(String),
    requestCreatedBy: requester.userId,
    domainJoinRequestId: requestId,
    domainJoinRequest: {
      id: requestId,
      teams: [
        {
          id: lead.teamId,
          name: expect.any(String),
          teamMembers: [
            {
              id: TeamMemberId.join(lead.teamId, lead.userId),
              userId: lead.userId,
              createdAt: expect.any(String)
            }
          ]
        }
      ]
    }
  }

  expect(await requestPaneFieldsOf()).toEqual(liveRequestPaneFields)
  await getKysely()
    .updateTable('User')
    .set({email: getTestEmail()})
    .where('id', '=', lead.userId)
    .execute()
  const viewerRequestAfterMove = await queryDomainJoinRequest(requestId, leadAuth)
  expect(viewerRequestAfterMove).toEqual({data: {viewer: {domainJoinRequest: null}}})
  expect(await requestPaneFieldsOf()).toEqual(liveRequestPaneFields)
  await expireDomainJoinRequest(requester.userId, domain)
  expect((await requestPaneFieldsOf()).domainJoinRequest).toBeNull()
})

test('a join request notification without a request id reads no request', async () => {
  const viewer = await signUp()
  const [requestNotificationId] = await insertNotifications(viewer.userId, [
    {
      type: 'REQUEST_TO_JOIN_ORG',
      email: viewer.email,
      requestCreatedBy: viewer.userId,
      domainJoinRequestId: null
    }
  ])

  expect(await paneFieldsOf(requestNotificationId!, {cookie: viewer.cookie})).toEqual({
    id: requestNotificationId,
    domainJoinRequest: null
  })
})

test.each(RECIPIENT_ONLY_FIELDS)(
  "%s.%s answers only the notification's recipient, and not through a token limited to one team",
  async (typeName, fieldName) => {
    const source = {userId: 'paneRecipient'}

    expect(
      await resolveSupportRule(typeName, fieldName, {
        authToken: new AuthToken({sub: 'paneRecipient', tms: []}),
        source
      })
    ).toBe(true)
    expect(
      await resolveSupportRule(typeName, fieldName, {
        authToken: new AuthToken({sub: 'someoneElse', tms: []}),
        source
      })
    ).toMatchObject({message: 'Viewer is incorrect user', extensions: {code: 'FORBIDDEN'}})
    expect(
      await resolveSupportRule(typeName, fieldName, {
        authToken: new AuthToken({sub: 'paneRecipient', tms: []}),
        source,
        grants: GRANTS_LIMITED_TO_ONE_TEAM
      })
    ).toMatchObject(LIMITED_TOKEN_ERROR)
  }
)
