import type {Insertable} from 'kysely'
import ms from 'ms'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import type {Notification} from '../postgres/types/pg'
import {insertSupportOrg, insertSupportUser} from '../support/__tests__/supportSeed'
import encodeAuthToken from '../utils/encodeAuthToken'
import {getActiveTeamIds} from '../utils/getActiveTeamIds'
import {
  acceptTeamInvitation,
  getTestDomain,
  getTestEmail,
  sendPublic,
  signUp,
  signUpWithEmail,
  type subscribeToNotifications,
  toAuthCookie
} from './common'

export const SECRET_TEXT = 'Only this team may read this thread'

export const LIMITED_TOKEN_ERROR = {
  message: 'This access token is limited to specific organizations, teams or pages',
  extensions: {code: 'FORBIDDEN'}
}

export const paragraphWithMentions = (text: string, mentions: {userId: string; label: string}[]) =>
  JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {type: 'text', text},
          ...mentions.map(({userId, label}) => ({type: 'mention', attrs: {id: userId, label}}))
        ]
      }
    ]
  })

export const mentionsOf = (users: {userId: string}[]) =>
  users.map(({userId}, idx) => ({userId, label: `person${idx}`}))

export const ADD_TEAM = `mutation AddTeam($newTeam: NewTeamInput!, $invitees: [Email!]) { addTeam(newTeam: $newTeam, invitees: $invitees) { team { id } } }`
export const ARCHIVE_TEAM = `mutation ArchiveTeam($teamId: ID!) { archiveTeam(teamId: $teamId) { __typename } }`

const START_TEAM_PROMPT = `
  mutation StartTeamPrompt($teamId: ID!) {
    startTeamPrompt(teamId: $teamId) {
      meeting {
        id
      }
    }
  }
`

export const JOIN_MEETING = `
  mutation JoinMeeting($meetingId: ID!) {
    joinMeeting(meetingId: $meetingId) {
      meetingId
    }
  }
`

const ADD_COMMENT = `
  mutation AddComment($comment: AddCommentInput!) {
    addComment(comment: $comment) {
      comment {
        id
      }
    }
  }
`

const MEETING_PROMPTS = `
  query MeetingPrompts($meetingId: ID!) {
    viewer {
      meeting(meetingId: $meetingId) {
        ... on TeamPromptMeeting {
          prompts {
            id
          }
        }
      }
    }
  }
`

const UPSERT_TEAM_PROMPT_RESPONSE = `
  mutation UpsertTeamPromptResponse($meetingId: ID!, $promptId: ID!, $content: String!) {
    upsertTeamPromptResponse(meetingId: $meetingId, promptId: $promptId, content: $content) {
      teamPromptResponse {
        id
      }
    }
  }
`

const SHARE_TEAM_PROMPT_RESPONSES = `
  mutation ShareTeamPromptResponses($meetingId: ID!) {
    shareTeamPromptResponses(meetingId: $meetingId) {
      responses {
        id
      }
    }
  }
`

const REMOVE_TEAM_MEMBER = `
  mutation RemoveTeamMember($teamId: ID!, $userId: ID!) {
    removeTeamMember(teamId: $teamId, userId: $userId) {
      __typename
    }
  }
`

const REQUEST_TO_JOIN_DOMAIN = `
  mutation RequestToJoinDomain {
    requestToJoinDomain {
      success
    }
  }
`

export type Auth = {cookie?: string; bearerToken?: string}
export type TestUser = Omit<Awaited<ReturnType<typeof signUp>>, 'password'>
export type NotificationFixtureRow = Omit<Insertable<Notification>, 'id' | 'userId'> & {id?: string}

export const send = async (query: string, variables: Record<string, unknown>, auth: Auth) => {
  const res = await sendPublic({query, variables, ...auth})
  expect(res.errors).toBeUndefined()
  return res.data
}

export const notificationIdOf = async (userId: string, type: Notification['type']) =>
  (
    await getKysely()
      .selectFrom('Notification')
      .select('id')
      .where('userId', '=', userId)
      .where('type', '=', type)
      .executeTakeFirstOrThrow()
  ).id

export const tokenFor = async (userId: string) =>
  encodeAuthToken(new AuthToken({sub: userId, tms: await getActiveTeamIds(userId)}))

export const impersonationTokenFor = async (userId: string) =>
  encodeAuthToken(
    new AuthToken({sub: userId, tms: await getActiveTeamIds(userId), rol: 'impersonate'})
  )

export const insertNotifications = async (userId: string, rows: NotificationFixtureRow[]) => {
  const rowIds = rows.map((row) => row.id ?? generateUID())
  await getKysely()
    .insertInto('Notification')
    .values(rows.map((row, idx) => ({...row, id: rowIds[idx]!, userId})))
    .execute()
  return rowIds
}

export const waitForSubscriptionPayload = async <T = Record<string, unknown>>(
  waitFor: Awaited<ReturnType<typeof subscribeToNotifications>>['waitFor'],
  subscriptionName: 'notificationSubscription' | 'teamSubscription',
  fieldName: string,
  matches: (payload: T) => boolean = () => true,
  timeoutMs = 3000
): Promise<T | null> => {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs)
  })
  const message = await Promise.race([
    waitFor(({type, payload}) => {
      const subscriptionPayload = payload?.data?.[subscriptionName]
      return (
        type === 'next' &&
        subscriptionPayload?.fieldName === fieldName &&
        subscriptionPayload[fieldName] != null &&
        matches(subscriptionPayload[fieldName])
      )
    }),
    timeout
  ])
  clearTimeout(timer)
  return message?.payload.data[subscriptionName][fieldName] ?? null
}

export const waitForNotificationPayload = <T = Record<string, unknown>>(
  waitFor: Awaited<ReturnType<typeof subscribeToNotifications>>['waitFor'],
  fieldName: string,
  matches?: (payload: T) => boolean,
  timeoutMs?: number
) =>
  waitForSubscriptionPayload<T>(waitFor, 'notificationSubscription', fieldName, matches, timeoutMs)

// the fields teammates' clients select when someone joins their team
export const NEW_TEAMMATE_EVENTS = `
  subscription NewTeammateEvents {
    teamSubscription {
      fieldName
      AcceptTeamInvitationPayload {
        teamMember {
          id
          isLead
          isNotRemoved
          teamId
          userId
          user {
            id
            picture
            preferredName
            isConnected
          }
        }
        team {
          id
          name
          sortOrder
        }
      }
    }
  }
`

export const newTeamMemberOf = (teamId: string, userId: string) => ({
  id: TeamMemberId.join(teamId, userId),
  isLead: false,
  isNotRemoved: true,
  teamId,
  userId,
  user: {
    id: userId,
    picture: expect.any(String),
    preferredName: expect.any(String),
    isConnected: expect.any(Boolean)
  }
})

export const startTeamPrompt = async (user: TestUser) => {
  const startTeamPromptResult = await send(
    START_TEAM_PROMPT,
    {teamId: user.teamId},
    {cookie: user.cookie}
  )
  return startTeamPromptResult.startTeamPrompt.meeting.id as string
}

export const joinNewTeam = async (owner: TestUser, invitee: TestUser) => {
  const addTeamResult = await send(
    ADD_TEAM,
    {
      newTeam: {name: `Team ${generateUID()}`, orgId: owner.orgId, isPublic: false},
      invitees: [invitee.email]
    },
    {cookie: owner.cookie}
  )
  const teamId = addTeamResult.addTeam.team.id as string
  const teammate = await acceptTeamInvitation(teamId, invitee)
  return {teamId, teammate}
}

export const insertSessionUser = async (label: string, joinedTeamIds: string[] = []) => {
  const userId = await insertSupportUser(label)
  const orgId = await insertSupportOrg([{userId}])
  const teamId = `team${label}|${generateUID()}`
  const pg = getKysely()
  await pg
    .insertInto('Team')
    .values({id: teamId, name: `Team ${teamId}`, orgId, createdBy: userId})
    .execute()
  const teamIds = [teamId, ...joinedTeamIds]
  await pg
    .insertInto('TeamMember')
    .values(
      teamIds.map((memberTeamId) => ({
        id: TeamMemberId.join(memberTeamId, userId),
        teamId: memberTeamId,
        userId,
        isLead: memberTeamId === teamId
      }))
    )
    .execute()
  return {
    userId,
    email: `${userId}@example.com`,
    teamId,
    orgId,
    cookie: toAuthCookie(new AuthToken({sub: userId, tms: teamIds}))
  }
}

export const setUpTaskTeam = async () => {
  const owner = await signUp()
  const [member, outsider] = await Promise.all([
    insertSessionUser('Member', [owner.teamId]),
    insertSessionUser('Outsider')
  ])
  return {owner, member, outsider}
}

export const setUpMentionTeam = async () => {
  const {owner, member, outsider} = await setUpTaskTeam()
  const meetingId = await startTeamPrompt(owner)
  await send(JOIN_MEETING, {meetingId}, {cookie: owner.cookie})
  const {id: discussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .where('discussionTopicId', '=', TeamMemberId.join(owner.teamId, owner.userId))
    .executeTakeFirstOrThrow()
  return {owner, member, outsider, meetingId, discussionId}
}

export const addMentionComment = async (
  author: TestUser,
  discussionId: string,
  mentionedUsers: {userId: string}[],
  isAnonymous = false
) => {
  await send(
    ADD_COMMENT,
    {
      comment: {
        content: paragraphWithMentions(SECRET_TEXT, mentionsOf(mentionedUsers)),
        discussionId,
        threadSortOrder: 0,
        isAnonymous
      }
    },
    {cookie: author.cookie}
  )
}

export const shareTeamPromptAnswer = async (
  author: TestUser,
  meetingId: string,
  content: string
) => {
  const auth = {cookie: author.cookie}
  const {viewer} = await send(MEETING_PROMPTS, {meetingId}, auth)
  const upserted = await send(
    UPSERT_TEAM_PROMPT_RESPONSE,
    {meetingId, promptId: viewer.meeting.prompts[0].id, content},
    auth
  )
  await send(SHARE_TEAM_PROMPT_RESPONSES, {meetingId}, auth)
  return upserted.upsertTeamPromptResponse.teamPromptResponse.id as string
}

export const setUpMention = async () => {
  const {owner, member, outsider, meetingId, discussionId} = await setUpMentionTeam()
  await addMentionComment(owner, discussionId, [member, outsider])
  return {owner, member, outsider, meetingId}
}

export const insertMentionCopy = async (
  meetingId: string,
  fromUserId: string,
  toUserId: string
) => {
  const mention = await getKysely()
    .selectFrom('Notification')
    .selectAll()
    .where('meetingId', '=', meetingId)
    .where('userId', '=', fromUserId)
    .where('type', '=', 'DISCUSSION_MENTIONED')
    .executeTakeFirstOrThrow()
  const copyId = generateUID()
  await getKysely()
    .insertInto('Notification')
    .values({...mention, id: copyId, userId: toUserId})
    .execute()
  return copyId
}

export const removeMember = async (owner: TestUser, member: TestUser) => {
  await send(
    REMOVE_TEAM_MEMBER,
    {teamId: owner.teamId, userId: member.userId},
    {cookie: owner.cookie}
  )
}

export const removeFromEveryTeam = async (userId: string) => {
  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: false})
    .where('userId', '=', userId)
    .execute()
}

export const setUpInterleavedHiddenRows = async () => {
  const owner = await signUp()
  const viewer = await signUp()
  const meetingOnLeftTeam = await startTeamPrompt(owner)
  const meetingOnOwnTeam = await startTeamPrompt(viewer)
  const baseCreatedAt = Date.now()
  const rowsNewestFirst: NotificationFixtureRow[] = [
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnOwnTeam},
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnLeftTeam},
    {type: 'KICKED_OUT', teamId: owner.teamId, evictorUserId: owner.userId},
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnLeftTeam},
    {type: 'TEAM_ARCHIVED', teamId: owner.teamId, archivorUserId: owner.userId},
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnLeftTeam}
  ]
  const rowIds = await insertNotifications(
    viewer.userId,
    rowsNewestFirst.map((row, idx) => ({...row, createdAt: new Date(baseCreatedAt - idx * 60_000)}))
  )
  return {viewer, rowIds}
}

export const setUpDomainJoin = async () => {
  const domain = getTestDomain()
  const lead = await signUpWithEmail(getTestEmail(domain))
  const requester = await signUpWithEmail(getTestEmail(domain))
  return {domain, lead, requester}
}

export const askToJoinDomain = async (requester: TestUser) => {
  const requestToJoinDomainResult = await send(
    REQUEST_TO_JOIN_DOMAIN,
    {},
    {cookie: requester.cookie}
  )
  return requestToJoinDomainResult.requestToJoinDomain.success as boolean
}

export const insertDomainJoinRequest = (createdBy: string, domain: string, expiresAt: Date) =>
  getKysely()
    .insertInto('DomainJoinRequest')
    .values({createdBy, domain, expiresAt})
    .returning('id')
    .executeTakeFirstOrThrow()

export const domainJoinRequestRowOf = (createdBy: string, domain: string) =>
  getKysely()
    .selectFrom('DomainJoinRequest')
    .selectAll()
    .where('createdBy', '=', createdBy)
    .where('domain', '=', domain)
    .executeTakeFirstOrThrow()

export const queryDomainJoinRequest = (requestId: string, auth: Auth) =>
  sendPublic({
    query: `
      query DomainJoinRequest($requestId: ID!) {
        viewer {
          domainJoinRequest(requestId: $requestId) {
            id
            domain
          }
        }
      }
    `,
    variables: {requestId},
    ...auth
  })

export const expireDomainJoinRequest = (createdBy: string, domain: string) =>
  getKysely()
    .updateTable('DomainJoinRequest')
    .set({expiresAt: new Date(Date.now() - ms('1m'))})
    .where('createdBy', '=', createdBy)
    .where('domain', '=', domain)
    .execute()
