import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {Polls} from 'parabol-client/types/constEnums'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {addTeammate, sendIntranet, sendPublic, signUp} from './common'

const START_CHECK_IN = `
  mutation StartCheckIn($teamId: ID!) {
    startCheckIn(teamId: $teamId) {
      meeting {
        id
      }
    }
  }
`

const ADD_AGENDA_ITEM = `
  mutation AddAgendaItem($newAgendaItem: CreateAgendaItemInput!) {
    addAgendaItem(newAgendaItem: $newAgendaItem) {
      agendaItem {
        id
      }
    }
  }
`

const END_CHECK_IN = `
  mutation EndCheckIn($meetingId: ID!) {
    endCheckIn(meetingId: $meetingId) {
      isKill
    }
  }
`

const CREATE_POLL = `
  mutation CreatePoll($newPoll: CreatePollInput!) {
    createPoll(newPoll: $newPoll) {
      pollId
      poll {
        id
        title
        allowMultiple
        isAnonymous
        hideResults
        options {
          title
        }
      }
    }
  }
`

const startCheckInDiscussion = async () => {
  const owner = await signUp()
  const {cookie, teamId, userId} = owner
  const started = await sendPublic({query: START_CHECK_IN, variables: {teamId}, cookie})
  expect(started.errors).toBeUndefined()
  const meetingId: string = started.data.startCheckIn.meeting.id
  const addedAgendaItem = await sendPublic({
    query: ADD_AGENDA_ITEM,
    variables: {
      newAgendaItem: {
        content: 'Hiring plan',
        pinned: false,
        teamId,
        teamMemberId: TeamMemberId.join(teamId, userId),
        meetingId
      }
    },
    cookie
  })
  expect(addedAgendaItem.errors).toBeUndefined()
  const {id: discussionId} = await getKysely()
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', meetingId)
    .executeTakeFirstOrThrow()
  return {cookie, userId, teamId, meetingId, discussionId}
}

const createPoll = (
  {
    discussionId,
    cookie,
    bearerToken
  }: {discussionId: string; cookie?: string; bearerToken?: string},
  overrides: Record<string, unknown> = {}
) =>
  sendPublic({
    query: CREATE_POLL,
    variables: {
      newPoll: {
        discussionId,
        threadSortOrder: 1,
        title: 'Should we hire a designer?',
        options: [{title: 'Yes'}, {title: 'No'}],
        ...overrides
      }
    },
    cookie,
    bearerToken
  })

const getErrorCode = (res: Awaited<ReturnType<typeof sendPublic>>) =>
  res.errors?.[0]?.extensions?.code as string | undefined

const countPolls = async (discussionId: string) => {
  const {count} = await getKysely()
    .selectFrom('Poll')
    .select(({fn}) => fn.countAll<string>().as('count'))
    .where('discussionId', '=', discussionId)
    .executeTakeFirstOrThrow()
  return Number(count)
}

test('createPoll stores the question, every choice in order and the settings', async () => {
  const discussion = await startCheckInDiscussion()
  const choices = ['Ship it', 'Wait a week', 'Never']

  const res = await createPoll(discussion, {
    title: 'When do we launch?',
    options: choices.map((title) => ({title})),
    allowMultiple: true
  })

  expect(res.errors).toBeUndefined()
  const {poll, pollId} = res.data.createPoll
  expect(pollId).toBe(poll.id)
  expect(poll.title).toBe('When do we launch?')
  expect(poll.options.map(({title}: {title: string}) => title)).toEqual(choices)
  expect(poll.allowMultiple).toBe(true)
  expect(poll.isAnonymous).toBe(false)
  expect(poll.hideResults).toBe(false)
  const stored = await getKysely()
    .selectFrom('Poll')
    .select(['createdById', 'teamId', 'meetingId', 'discussionId', 'threadSortOrder', 'endedAt'])
    .where('discussionId', '=', discussion.discussionId)
    .executeTakeFirstOrThrow()
  expect(stored).toEqual({
    createdById: discussion.userId,
    teamId: discussion.teamId,
    meetingId: discussion.meetingId,
    discussionId: discussion.discussionId,
    threadSortOrder: 1,
    endedAt: null
  })
})

test('createPoll saves the anonymous and hide-results settings', async () => {
  const discussion = await startCheckInDiscussion()

  const res = await createPoll(discussion, {isAnonymous: true, hideResults: true})

  expect(res.errors).toBeUndefined()
  expect(res.data.createPoll.poll).toMatchObject({
    allowMultiple: false,
    isAnonymous: true,
    hideResults: true
  })
})

test('createPoll trims the question and every choice', async () => {
  const discussion = await startCheckInDiscussion()

  const res = await createPoll(discussion, {
    title: '  Best day for the offsite?  ',
    options: [{title: '  Monday '}, {title: 'Friday  '}]
  })

  expect(res.errors).toBeUndefined()
  const {poll} = res.data.createPoll
  expect(poll.title).toBe('Best day for the offsite?')
  expect(poll.options.map(({title}: {title: string}) => title)).toEqual(['Monday', 'Friday'])
})

test('createPoll refuses 7 choices, a blank choice, an 81-character choice and two choices that differ only in case', async () => {
  const discussion = await startCheckInDiscussion()
  const sevenChoices = Array.from({length: Polls.MAX_OPTIONS + 1}, (_, idx) => ({
    title: `Choice ${idx}`
  }))
  const tooLongChoice = 'a'.repeat(Polls.MAX_OPTION_TITLE_LENGTH + 1)

  const codes = {
    sevenChoices: getErrorCode(await createPoll(discussion, {options: sevenChoices})),
    blankChoice: getErrorCode(
      await createPoll(discussion, {options: [{title: 'Yes'}, {title: '   '}]})
    ),
    tooLongChoice: getErrorCode(
      await createPoll(discussion, {options: [{title: 'Yes'}, {title: tooLongChoice}]})
    ),
    caseOnlyDuplicate: getErrorCode(
      await createPoll(discussion, {options: [{title: 'Yes'}, {title: ' yes '}]})
    )
  }

  expect(codes).toEqual({
    sevenChoices: 'BAD_USER_INPUT',
    blankChoice: 'BAD_USER_INPUT',
    tooLongChoice: 'BAD_USER_INPUT',
    caseOnlyDuplicate: 'BAD_USER_INPUT'
  })
  expect(await countPolls(discussion.discussionId)).toBe(0)
})

test('createPoll accepts 6 choices and an 80-character choice', async () => {
  const discussion = await startCheckInDiscussion()
  const options = [
    ...Array.from({length: Polls.MAX_OPTIONS - 1}, (_, idx) => ({title: `Choice ${idx}`})),
    {title: 'a'.repeat(Polls.MAX_OPTION_TITLE_LENGTH)}
  ]

  const res = await createPoll(discussion, {options})

  expect(res.errors).toBeUndefined()
  expect(res.data.createPoll.poll.options).toHaveLength(Polls.MAX_OPTIONS)
})

test('createPoll refuses someone who is on the team but not in the meeting', async () => {
  const discussion = await startCheckInDiscussion()
  const {bearerToken} = await addTeammate(discussion.teamId)

  const res = await createPoll({discussionId: discussion.discussionId, bearerToken})

  expect(getErrorCode(res)).toBe('FORBIDDEN')
  expect(await countPolls(discussion.discussionId)).toBe(0)
})

test('createPoll refuses an ended meeting', async () => {
  const discussion = await startCheckInDiscussion()
  const ended = await sendPublic({
    query: END_CHECK_IN,
    variables: {meetingId: discussion.meetingId},
    cookie: discussion.cookie
  })
  expect(ended.errors).toBeUndefined()

  const res = await createPoll(discussion)

  expect(getErrorCode(res)).toBe('CONFLICT')
  expect(await countPolls(discussion.discussionId)).toBe(0)
})

test('createPoll refuses a discussion that does not exist', async () => {
  const {cookie} = await startCheckInDiscussion()

  const res = await createPoll({discussionId: 'missingDiscussion', cookie})

  expect(getErrorCode(res)).toBe('NOT_FOUND')
})

const ADD_COMMENT = `
  mutation AddComment($comment: AddCommentInput!) {
    addComment(comment: $comment) {
      comment {
        id
      }
    }
  }
`

const READ_THREAD = `
  query ReadThread($discussionId: ID!) {
    viewer {
      discussion(id: $discussionId) {
        thread {
          edges {
            node {
              __typename
              id
              replies {
                __typename
                id
              }
              ... on Poll {
                title
                deletedAt
                closedAt
                closedBy {
                  id
                }
                viewerOptionIds
                voters {
                  id
                }
                options {
                  id
                  pollId
                  updatedAt
                  voteCount
                  voteUserIds
                  voters {
                    id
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

type ThreadItemAsSeen = {
  __typename: string
  id: string
  replies: {__typename: string; id: string}[]
}

type PollAsSeen = ThreadItemAsSeen & {
  title: string
  deletedAt: string | null
  closedAt: string | null
  closedBy: {id: string} | null
  viewerOptionIds: string[]
  voters: {id: string}[]
  options: {
    id: string
    pollId: string
    updatedAt: string
    voteCount: number | null
    voteUserIds: string[]
    voters: {id: string}[] | null
  }[]
}

type ViewerAuth = {cookie?: string; bearerToken?: string}

const readThreadAs = async (viewerAuth: ViewerAuth, discussionId: string) => {
  const res = await sendPublic({query: READ_THREAD, variables: {discussionId}, ...viewerAuth})
  expect(res.errors).toBeUndefined()
  const edges: {node: PollAsSeen}[] = res.data.viewer.discussion.thread.edges
  return edges.map(({node}) => node)
}

const readPollAs = async (viewerAuth: ViewerAuth, discussionId: string, pollId: number) => {
  const thread = await readThreadAs(viewerAuth, discussionId)
  const poll = thread.find(({id}) => id === CipherId.toClient(pollId, 'poll'))
  if (!poll) throw new Error(`Poll ${pollId} is not in the thread`)
  return poll
}

const startPoll = async (overrides: Record<string, unknown> = {}) => {
  const discussion = await startCheckInDiscussion()
  const [firstTeammate, secondTeammate] = await Promise.all([
    addTeammate(discussion.teamId),
    addTeammate(discussion.teamId)
  ])
  const created = await createPoll(discussion, overrides)
  expect(created.errors).toBeUndefined()
  const {id: pollId} = await getKysely()
    .selectFrom('Poll')
    .select('id')
    .where('discussionId', '=', discussion.discussionId)
    .executeTakeFirstOrThrow()
  const optionRows = await getKysely()
    .selectFrom('PollOption')
    .select('id')
    .where('pollId', '=', pollId)
    .orderBy('id')
    .execute()
  const optionRowIds = optionRows.map(({id}) => id)
  const castVotes = (voteUserIdsByOption: string[][]) =>
    Promise.all(
      optionRowIds.map((optionRowId, idx) =>
        getKysely()
          .updateTable('PollOption')
          .set({voteUserIds: voteUserIdsByOption[idx] ?? []})
          .where('id', '=', optionRowId)
          .execute()
      )
    )
  const readPoll = (viewerAuth: ViewerAuth) =>
    readPollAs(viewerAuth, discussion.discussionId, pollId)
  return {
    viewerId: discussion.userId,
    viewerAuth: {cookie: discussion.cookie},
    firstTeammateId: firstTeammate.userId,
    secondTeammateId: secondTeammate.userId,
    secondTeammateAuth: {bearerToken: secondTeammate.bearerToken},
    pollId,
    optionIds: optionRowIds.map((optionRowId) => CipherId.toClient(optionRowId, 'pollOption')),
    castVotes,
    readPoll
  }
}

test('a member who has not voted sees null counts and the turnout', async () => {
  const {viewerAuth, firstTeammateId, secondTeammateId, pollId, optionIds, castVotes, readPoll} =
    await startPoll()
  await castVotes([[firstTeammateId], [secondTeammateId]])

  const poll = await readPoll(viewerAuth)

  expect(poll.id).toBe(CipherId.toClient(pollId, 'poll'))
  expect(poll.options.map(({id}) => id)).toEqual(optionIds)
  expect(poll.options.map(({pollId: optionPollId}) => optionPollId)).toEqual([poll.id, poll.id])
  expect(poll.options.map(({voteCount}) => voteCount)).toEqual([null, null])
  expect(poll.options.map(({voters}) => voters)).toEqual([null, null])
  expect(poll.options.map(({voteUserIds}) => voteUserIds)).toEqual([[], []])
  expect(poll.voters.map(({id}) => id).sort()).toEqual([firstTeammateId, secondTeammateId].sort())
  expect(poll.viewerOptionIds).toEqual([])
})

test('after voting, counts show; on an anonymous poll option voters stay null', async () => {
  const named = await startPoll({allowMultiple: true})
  const anonymous = await startPoll({allowMultiple: true, isAnonymous: true})
  await named.castVotes([[named.viewerId, named.firstTeammateId], [named.firstTeammateId]])
  await anonymous.castVotes([
    [anonymous.viewerId, anonymous.firstTeammateId],
    [anonymous.firstTeammateId]
  ])

  const namedPoll = await named.readPoll(named.viewerAuth)
  const anonymousPoll = await anonymous.readPoll(anonymous.viewerAuth)

  expect(namedPoll.options.map(({voteCount}) => voteCount)).toEqual([2, 1])
  expect(namedPoll.options.map(({voters}) => voters?.map(({id}) => id))).toEqual([
    [named.viewerId, named.firstTeammateId],
    [named.firstTeammateId]
  ])
  expect(namedPoll.viewerOptionIds).toEqual([named.optionIds[0]])
  expect(namedPoll.voters).toHaveLength(2)
  expect(anonymousPoll.options.map(({voteCount}) => voteCount)).toEqual([2, 1])
  expect(anonymousPoll.options.map(({voters}) => voters)).toEqual([null, null])
  expect(anonymousPoll.options.map(({voteUserIds}) => voteUserIds)).toEqual([[], []])
  expect(anonymousPoll.viewerOptionIds).toEqual([anonymous.optionIds[0]])
  expect(anonymousPoll.voters).toHaveLength(2)
})

test('with hideResults, counts stay null for voters until closed', async () => {
  const {viewerId, viewerAuth, firstTeammateId, secondTeammateAuth, pollId, castVotes, readPoll} =
    await startPoll({hideResults: true})
  await castVotes([[viewerId], [firstTeammateId]])

  const openPoll = await readPoll(viewerAuth)
  await getKysely()
    .updateTable('Poll')
    .set({endedAt: new Date(), closedById: viewerId})
    .where('id', '=', pollId)
    .execute()
  const closedPoll = await readPoll(viewerAuth)
  const closedPollForNonVoter = await readPoll(secondTeammateAuth)

  expect(openPoll.closedAt).toBeNull()
  expect(openPoll.closedBy).toBeNull()
  expect(openPoll.options.map(({voteCount}) => voteCount)).toEqual([null, null])
  expect(closedPoll.closedAt).not.toBeNull()
  expect(closedPoll.closedBy).toEqual({id: viewerId})
  expect(closedPoll.options.map(({voteCount}) => voteCount)).toEqual([1, 1])
  expect(closedPollForNonVoter.options.map(({voteCount}) => voteCount)).toEqual([1, 1])
})

test('on an anonymous poll, the turnout order does not depend on who picked what', async () => {
  const {viewerId, viewerAuth, firstTeammateId, secondTeammateId, castVotes, readPoll} =
    await startPoll({isAnonymous: true})

  await castVotes([[secondTeammateId, viewerId], [firstTeammateId]])
  const firstSpread = await readPoll(viewerAuth)
  await castVotes([[firstTeammateId], [viewerId, secondTeammateId]])
  const secondSpread = await readPoll(viewerAuth)

  const firstVoterIds = firstSpread.voters.map(({id}) => id)
  expect(firstVoterIds).toEqual([viewerId, firstTeammateId, secondTeammateId].sort())
  expect(secondSpread.voters.map(({id}) => id)).toEqual(firstVoterIds)
})

const paragraph = (text: string) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]})

const replyTo = async (
  {discussionId, cookie}: {discussionId: string; cookie: string},
  threadParentId: string
) => {
  const res = await sendPublic({
    query: ADD_COMMENT,
    variables: {comment: {content: paragraph('Count me in'), discussionId, threadParentId}},
    cookie
  })
  expect(res.errors).toBeUndefined()
  return res.data.addComment.comment.id as string
}

test('a reply to a poll appears in poll.replies', async () => {
  const discussion = await startCheckInDiscussion()
  const created = await createPoll(discussion)
  expect(created.errors).toBeUndefined()
  const pollClientId: string = created.data.createPoll.poll.id

  const replyId = await replyTo(discussion, pollClientId)

  const thread = await readThreadAs({cookie: discussion.cookie}, discussion.discussionId)
  expect(thread.map(({__typename, id, replies}) => ({__typename, id, replies}))).toEqual([
    {__typename: 'Poll', id: pollClientId, replies: [{__typename: 'Comment', id: replyId}]}
  ])
  const storedReply = await getKysely()
    .selectFrom('Comment')
    .select('threadParentId')
    .where('id', '=', replyId)
    .executeTakeFirstOrThrow()
  expect(storedReply.threadParentId).toBe(pollClientId)
})

test('a deleted poll with no replies is left out; with a reply it stays', async () => {
  const discussion = await startCheckInDiscussion()
  const withReply = await createPoll(discussion, {threadSortOrder: 1})
  const withoutReply = await createPoll(discussion, {threadSortOrder: 2})
  expect(withReply.errors).toBeUndefined()
  expect(withoutReply.errors).toBeUndefined()
  const withReplyId: string = withReply.data.createPoll.poll.id
  const replyId = await replyTo(discussion, withReplyId)
  await getKysely()
    .updateTable('PollOption')
    .set({voteUserIds: [discussion.userId]})
    .where('pollId', 'in', (eb) =>
      eb.selectFrom('Poll').select('id').where('discussionId', '=', discussion.discussionId)
    )
    .execute()
  await getKysely()
    .updateTable('Poll')
    .set({deletedAt: new Date()})
    .where('discussionId', '=', discussion.discussionId)
    .execute()

  const thread = await readThreadAs({cookie: discussion.cookie}, discussion.discussionId)

  expect(
    thread.map(({id, replies, title, deletedAt, options, voters, viewerOptionIds}) => ({
      id,
      replies,
      title,
      isDeleted: deletedAt !== null,
      options,
      voters,
      viewerOptionIds
    }))
  ).toEqual([
    {
      id: withReplyId,
      replies: [{__typename: 'Comment', id: replyId}],
      title: '[deleted]',
      isDeleted: true,
      options: [],
      voters: [],
      viewerOptionIds: []
    }
  ])
})

test('a leftover poll with no question is left out and the thread still loads', async () => {
  const discussion = await startCheckInDiscussion()
  const created = await createPoll(discussion, {threadSortOrder: 2})
  expect(created.errors).toBeUndefined()
  await getKysely()
    .insertInto('Poll')
    .values({
      createdById: discussion.userId,
      teamId: discussion.teamId,
      meetingId: discussion.meetingId,
      discussionId: discussion.discussionId,
      threadSortOrder: 1,
      title: null
    })
    .execute()

  const thread = await readThreadAs({cookie: discussion.cookie}, discussion.discussionId)

  expect(thread.map(({id}) => id)).toEqual([created.data.createPoll.poll.id])
})

const HARD_DELETE_USER = `
  mutation HardDeleteUser($userId: ID!) {
    hardDeleteUser(userId: $userId) {
      user {
        id
      }
    }
  }
`

const READ_POLL_AUTHORS = `
  query ReadPollAuthors($discussionId: ID!) {
    viewer {
      discussion(id: $discussionId) {
        thread {
          edges {
            node {
              id
              createdBy
              createdByUser {
                id
              }
            }
          }
        }
      }
    }
  }
`

test('hard-deleting a user who started a poll and voted in it keeps the poll and drops their vote', async () => {
  const {viewerId, viewerAuth, firstTeammateId, secondTeammateId, pollId, castVotes, readPoll} =
    await startPoll()
  await getKysely()
    .updateTable('Poll')
    .set({createdById: firstTeammateId})
    .where('id', '=', pollId)
    .execute()
  await castVotes([[firstTeammateId, viewerId], [secondTeammateId]])

  const deleted = await sendIntranet({
    query: HARD_DELETE_USER,
    variables: {userId: firstTeammateId}
  })
  const poll = await readPoll(viewerAuth)
  const {discussionId} = await getKysely()
    .selectFrom('Poll')
    .select('discussionId')
    .where('id', '=', pollId)
    .executeTakeFirstOrThrow()
  const authors = await sendPublic({
    query: READ_POLL_AUTHORS,
    variables: {discussionId},
    ...viewerAuth
  })

  expect(deleted.errors).toBeUndefined()
  expect(authors.errors).toBeUndefined()
  expect(authors.data.viewer.discussion.thread.edges).toEqual([
    {
      node: {
        id: CipherId.toClient(pollId, 'poll'),
        createdBy: null,
        createdByUser: {id: 'aGhostUser'}
      }
    }
  ])
  expect(poll.options.map(({voteCount}) => voteCount)).toEqual([1, 1])
  expect(poll.voters.map(({id}) => id).sort()).toEqual([viewerId, secondTeammateId].sort())
  // Different timestamps would reveal which choice lost a vote.
  expect(poll.options[0]!.updatedAt).toEqual(poll.options[1]!.updatedAt)
})
