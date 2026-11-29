import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import {sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'

afterAll(async () => {
  await getKysely().destroy()
})

const SECRET_TEXT = 'Only this team may read this thread'

const paragraphWithMentions = (text: string, mentions: {userId: string; label: string}[]) =>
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

const START_TEAM_PROMPT = `
  mutation StartTeamPrompt($teamId: ID!) {
    startTeamPrompt(teamId: $teamId) {
      meeting {
        id
      }
    }
  }
`

const JOIN_MEETING = `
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

const REMOVE_TEAM_MEMBER = `
  mutation RemoveTeamMember($teamId: ID!, $userId: ID!) {
    removeTeamMember(teamId: $teamId, userId: $userId) {
      __typename
    }
  }
`

const MENTION_NOTIFICATIONS = `
  query MentionNotifications {
    viewer {
      notifications(first: 20) {
        edges {
          node {
            __typename
            id
            type
            ... on NotifyDiscussionMentioned {
              comment {
                plaintextContent
              }
              discussion {
                thread(first: 10) {
                  edges {
                    node {
                      ... on Comment {
                        plaintextContent
                      }
                    }
                  }
                }
              }
            }
            ... on NotifyKickedOut {
              team {
                id
              }
            }
            ... on NotifyTeamArchived {
              team {
                id
              }
            }
          }
        }
      }
    }
  }
`

const MARK_READ = `
  mutation MarkRead($notificationId: ID!) {
    setNotificationStatus(notificationId: $notificationId, status: READ) {
      notification {
        id
        status
        ... on NotifyDiscussionMentioned {
          comment {
            plaintextContent
          }
          discussion {
            thread(first: 10) {
              edges {
                node {
                  ... on Comment {
                    plaintextContent
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`

const PAGED_NOTIFICATIONS = `
  query PagedNotifications($after: DateTime) {
    viewer {
      notifications(
        first: 2
        after: $after
        types: [MEETING_STAGE_TIME_LIMIT_END, KICKED_OUT, TEAM_ARCHIVED]
      ) {
        edges {
          node {
            id
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
`

type Auth = {cookie?: string; bearerToken?: string}
type User = Awaited<ReturnType<typeof signUp>>
type NotificationNode = {id: string; type: string; team?: {id: string}}
type NotificationsData = {viewer: {notifications: {edges: {node: NotificationNode}[]}}}

const send = async (query: string, variables: Record<string, unknown>, auth: Auth) => {
  const res = await sendPublic({query, variables, ...auth})
  expect(res.errors).toBeUndefined()
  return res.data
}

const nodesOf = (data: NotificationsData) => data.viewer.notifications.edges.map(({node}) => node)

const tokenFor = async (userId: string, tms?: string[]) => {
  const teamIds =
    tms ??
    (
      await getKysely()
        .selectFrom('TeamMember')
        .select('teamId')
        .where('userId', '=', userId)
        .where('isNotRemoved', '=', true)
        .execute()
    ).map(({teamId}) => teamId)
  return encodeAuthToken(new AuthToken({sub: userId, tms: teamIds}))
}

const startTeamPrompt = async (user: User) => {
  const started = await send(START_TEAM_PROMPT, {teamId: user.teamId}, {cookie: user.cookie})
  return started.startTeamPrompt.meeting.id as string
}

const setUpMention = async () => {
  const owner = await signUp()
  const member = await signUp()
  const outsider = await signUp()
  await getKysely()
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(owner.teamId, member.userId),
      teamId: owner.teamId,
      userId: member.userId,
      isLead: false
    })
    .execute()
  const meetingId = await startTeamPrompt(owner)
  await send(JOIN_MEETING, {meetingId}, {cookie: owner.cookie})
  const {id: discussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .where('discussionTopicId', '=', TeamMemberId.join(owner.teamId, owner.userId))
    .executeTakeFirstOrThrow()
  await send(
    ADD_COMMENT,
    {
      comment: {
        content: paragraphWithMentions(SECRET_TEXT, [
          {userId: member.userId, label: 'member'},
          {userId: outsider.userId, label: 'outsider'}
        ]),
        discussionId,
        threadSortOrder: 0
      }
    },
    {cookie: owner.cookie}
  )
  return {owner, member, outsider, meetingId}
}

const removeMember = async (owner: User, member: User) => {
  await send(
    REMOVE_TEAM_MEMBER,
    {teamId: owner.teamId, userId: member.userId},
    {cookie: owner.cookie}
  )
}

test('a member removed from a team no longer reads its thread through an old mention', async () => {
  const {owner, member} = await setUpMention()
  const before = await send(MENTION_NOTIFICATIONS, {}, {bearerToken: await tokenFor(member.userId)})
  expect(JSON.stringify(before)).toContain(SECRET_TEXT)

  await removeMember(owner, member)

  const after = await send(MENTION_NOTIFICATIONS, {}, {bearerToken: await tokenFor(member.userId)})
  expect(nodesOf(after).map(({type}) => type)).not.toContain('DISCUSSION_MENTIONED')
  expect(nodesOf(after)).toContainEqual(
    expect.objectContaining({type: 'KICKED_OUT', team: {id: owner.teamId}})
  )
  expect(JSON.stringify(after)).not.toContain(SECRET_TEXT)
})

test('an access token held by the removed member hides the thread too', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  const bearerToken = await createPersonalAccessToken(
    ['USERS_READ', 'MEETINGS_READ', 'COMMENTS_READ'],
    {
      cookie: member.cookie
    }
  )

  const data = await send(MENTION_NOTIFICATIONS, {}, {bearerToken})

  expect(nodesOf(data).map(({type}) => type)).not.toContain('DISCUSSION_MENTIONED')
  expect(nodesOf(data).map(({type}) => type)).toContain('KICKED_OUT')
  expect(JSON.stringify(data)).not.toContain(SECRET_TEXT)
})

test('someone mentioned from outside the team never sees the thread', async () => {
  const {outsider} = await setUpMention()

  const data = await send(MENTION_NOTIFICATIONS, {}, {cookie: outsider.cookie})

  expect(nodesOf(data).map(({type}) => type)).not.toContain('DISCUSSION_MENTIONED')
  expect(JSON.stringify(data)).not.toContain(SECRET_TEXT)
})

test('a viewer on no team still gets KICKED_OUT and TEAM_ARCHIVED rows about the team', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  await getKysely()
    .insertInto('Notification')
    .values({
      id: generateUID(),
      type: 'TEAM_ARCHIVED',
      userId: member.userId,
      teamId: owner.teamId,
      archivorUserId: owner.userId
    })
    .execute()

  const data = await send(
    MENTION_NOTIFICATIONS,
    {},
    {bearerToken: await tokenFor(member.userId, [])}
  )

  const types = nodesOf(data).map(({type}) => type)
  expect(types).toContain('KICKED_OUT')
  expect(types).toContain('TEAM_ARCHIVED')
  expect(types).not.toContain('DISCUSSION_MENTIONED')
})

test('rejoining the team shows the mention again', async () => {
  const {owner, member} = await setUpMention()
  await removeMember(owner, member)
  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: true})
    .where('id', '=', TeamMemberId.join(owner.teamId, member.userId))
    .execute()

  const data = await send(MENTION_NOTIFICATIONS, {}, {bearerToken: await tokenFor(member.userId)})

  expect(JSON.stringify(data)).toContain(SECRET_TEXT)
})

test('hidden rows do not skew pagination', async () => {
  const owner = await signUp()
  const viewer = await signUp()
  const meetingOnLeftTeam = await startTeamPrompt(owner)
  const meetingOnOwnTeam = await startTeamPrompt(viewer)
  const base = Date.now()
  const rows = [
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnOwnTeam},
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnLeftTeam},
    {type: 'KICKED_OUT', teamId: owner.teamId, evictorUserId: owner.userId},
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnLeftTeam},
    {type: 'TEAM_ARCHIVED', teamId: owner.teamId, archivorUserId: owner.userId},
    {type: 'MEETING_STAGE_TIME_LIMIT_END', meetingId: meetingOnLeftTeam}
  ] as const
  const rowIds = rows.map(() => generateUID())
  await getKysely()
    .insertInto('Notification')
    .values(
      rows.map((row, idx) => ({
        ...row,
        id: rowIds[idx]!,
        userId: viewer.userId,
        createdAt: new Date(base - idx * 60_000)
      }))
    )
    .execute()

  const firstPage = await send(PAGED_NOTIFICATIONS, {}, {cookie: viewer.cookie})
  expect(nodesOf(firstPage).map(({id}) => id)).toEqual([rowIds[0], rowIds[2]])
  expect(firstPage.viewer.notifications.pageInfo.hasNextPage).toBe(true)

  const secondPage = await send(
    PAGED_NOTIFICATIONS,
    {after: firstPage.viewer.notifications.pageInfo.endCursor},
    {cookie: viewer.cookie}
  )
  expect(nodesOf(secondPage).map(({id}) => id)).toEqual([rowIds[4]])
  expect(secondPage.viewer.notifications.pageInfo.hasNextPage).toBe(false)
})

test('marking an old mention read after leaving does not return its thread', async () => {
  const {owner, member} = await setUpMention()
  const mentionId = nodesOf(
    await send(MENTION_NOTIFICATIONS, {}, {bearerToken: await tokenFor(member.userId)})
  ).find(({type}) => type === 'DISCUSSION_MENTIONED')!.id
  await removeMember(owner, member)
  const auth = {bearerToken: await tokenFor(member.userId)}
  const kickedOutId = nodesOf(await send(MENTION_NOTIFICATIONS, {}, auth)).find(
    ({type}) => type === 'KICKED_OUT'
  )!.id

  const hidden = await sendPublic({
    query: MARK_READ,
    variables: {notificationId: mentionId},
    ...auth
  })

  expect(hidden.errors).toBeUndefined()
  expect(hidden.data.setNotificationStatus.notification).toBeNull()
  expect(JSON.stringify(hidden)).not.toContain(SECRET_TEXT)
  const visible = await send(MARK_READ, {notificationId: kickedOutId}, auth)
  expect(visible.setNotificationStatus.notification).toEqual({id: kickedOutId, status: 'READ'})
})
