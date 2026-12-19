import {sql} from 'kysely'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {Polls} from 'parabol-client/types/constEnums'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import {getPollBlocks} from '../graphql/mutations/helpers/summaryPage/getPollBlocks'
import getKysely from '../postgres/getKysely'
import {CipherId} from '../utils/CipherId'
import {
  addTeammate,
  sendIntranet,
  sendPublic,
  signUp,
  subscribeToNotifications,
  waitUntil
} from './common'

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

test('after voting, counts show; an open anonymous poll keeps counts and option voters hidden', async () => {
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
  expect(anonymousPoll.options.map(({voteCount}) => voteCount)).toEqual([null, null])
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

const VOTE_POLL_FIELDS = `
  poll {
    id
    viewerOptionIds
    voters {
      id
    }
    options {
      id
      voteCount
      voteUserIds
      voters {
        id
      }
    }
  }
`

const VOTE_POLL = `
  mutation VotePoll($pollId: ID!, $optionIds: [ID!]!) {
    votePoll(pollId: $pollId, optionIds: $optionIds) {
      ${VOTE_POLL_FIELDS}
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

const votePoll = (viewerAuth: ViewerAuth, pollId: string, optionIds: string[]) =>
  sendPublic({query: VOTE_POLL, variables: {pollId, optionIds}, ...viewerAuth})

const readStoredVotes = async (pollId: number) => {
  const rows = await getKysely()
    .selectFrom('PollOption')
    .select('voteUserIds')
    .where('pollId', '=', pollId)
    .orderBy('id')
    .execute()
  return rows.map(({voteUserIds}) => voteUserIds)
}

const readOptionIds = async (pollId: number) => {
  const rows = await getKysely()
    .selectFrom('PollOption')
    .select('id')
    .where('pollId', '=', pollId)
    .orderBy('id')
    .execute()
  return rows.map(({id}) => CipherId.toClient(id, 'pollOption'))
}

const createPollIn = async (
  discussion: Awaited<ReturnType<typeof startCheckInDiscussion>>,
  overrides: Record<string, unknown> = {}
) => {
  const created = await createPoll(discussion, overrides)
  expect(created.errors).toBeUndefined()
  const pollClientId: string = created.data.createPoll.poll.id
  const pollId = CipherId.fromClient(pollClientId)[0]
  return {pollClientId, pollId, optionIds: await readOptionIds(pollId)}
}

const startLonePoll = async (overrides: Record<string, unknown> = {}) => {
  const discussion = await startCheckInDiscussion()
  return {
    discussion,
    viewerId: discussion.userId,
    viewerAuth: {cookie: discussion.cookie},
    ...(await createPollIn(discussion, overrides))
  }
}

test('an anonymous poll shows its counts once closed, but never who picked what', async () => {
  const {discussion, viewerId, viewerAuth, pollClientId, pollId, optionIds} = await startLonePoll({
    isAnonymous: true
  })
  const vote = await votePoll(viewerAuth, pollClientId, [optionIds[0]!])
  expect(vote.errors).toBeUndefined()

  const openPoll = await readPollAs(viewerAuth, discussion.discussionId, pollId)
  await getKysely()
    .updateTable('Poll')
    .set({endedAt: new Date(), closedById: viewerId})
    .where('id', '=', pollId)
    .execute()
  const closedPoll = await readPollAs(viewerAuth, discussion.discussionId, pollId)

  expect(openPoll.options.map(({voteCount}) => voteCount)).toEqual([null, null])
  expect(openPoll.viewerOptionIds).toEqual([optionIds[0]])
  expect(openPoll.voters.map(({id}) => id)).toEqual([viewerId])
  expect(closedPoll.options.map(({voteCount}) => voteCount)).toEqual([1, 0])
  expect(closedPoll.options.map(({voters}) => voters)).toEqual([null, null])
})

test('a vote moves when you pick another choice and clears with []', async () => {
  const {viewerId, viewerAuth, firstTeammateId, pollId, optionIds, castVotes} = await startPoll()
  await castVotes([[firstTeammateId], []])
  const pollClientId = CipherId.toClient(pollId, 'poll')

  const firstVote = await votePoll(viewerAuth, pollClientId, [optionIds[0]!])
  const storedAfterFirstVote = await readStoredVotes(pollId)
  const movedVote = await votePoll(viewerAuth, pollClientId, [optionIds[1]!])
  const storedAfterMovedVote = await readStoredVotes(pollId)
  const clearedVote = await votePoll(viewerAuth, pollClientId, [])
  const storedAfterClearedVote = await readStoredVotes(pollId)

  expect(firstVote.errors).toBeUndefined()
  expect(firstVote.data.votePoll.poll.viewerOptionIds).toEqual([optionIds[0]])
  expect(
    firstVote.data.votePoll.poll.options.map(({voteCount}: {voteCount: number}) => voteCount)
  ).toEqual([2, 0])
  expect(storedAfterFirstVote).toEqual([[firstTeammateId, viewerId], []])
  expect(movedVote.errors).toBeUndefined()
  expect(movedVote.data.votePoll.poll.viewerOptionIds).toEqual([optionIds[1]])
  expect(storedAfterMovedVote).toEqual([[firstTeammateId], [viewerId]])
  expect(clearedVote.errors).toBeUndefined()
  expect(clearedVote.data.votePoll.poll.viewerOptionIds).toEqual([])
  expect(storedAfterClearedVote).toEqual([[firstTeammateId], []])
})

test('a pick-many poll keeps every choice in one vote', async () => {
  const {viewerId, viewerAuth, pollClientId, pollId, optionIds} = await startLonePoll({
    allowMultiple: true
  })

  const res = await votePoll(viewerAuth, pollClientId, optionIds)

  expect(res.errors).toBeUndefined()
  expect(res.data.votePoll.poll.viewerOptionIds).toEqual(optionIds)
  expect(await readStoredVotes(pollId)).toEqual([[viewerId], [viewerId]])
})

test('two choices on a pick-one poll is BAD_USER_INPUT; an option from another poll is BAD_USER_INPUT', async () => {
  const pickOne = await startLonePoll({threadSortOrder: 1})
  const otherPoll = await createPollIn(pickOne.discussion, {threadSortOrder: 2})
  const {viewerAuth, pollClientId, optionIds} = pickOne

  const codes = {
    twoChoices: getErrorCode(await votePoll(viewerAuth, pollClientId, optionIds)),
    otherPollOption: getErrorCode(
      await votePoll(viewerAuth, pollClientId, [otherPoll.optionIds[0]!])
    ),
    pollIdAsOption: getErrorCode(await votePoll(viewerAuth, pollClientId, [pollClientId]))
  }

  expect(codes).toEqual({
    twoChoices: 'BAD_USER_INPUT',
    otherPollOption: 'BAD_USER_INPUT',
    pollIdAsOption: 'BAD_USER_INPUT'
  })
  expect(await readStoredVotes(pickOne.pollId)).toEqual([[], []])
})

test('voting on a closed poll, a deleted poll, or after the meeting ended is CONFLICT', async () => {
  const closedPoll = await startLonePoll({threadSortOrder: 1})
  const {discussion, viewerId, viewerAuth} = closedPoll
  const deletedPoll = await createPollIn(discussion, {threadSortOrder: 2})
  const openPoll = await createPollIn(discussion, {threadSortOrder: 3})
  await getKysely()
    .updateTable('Poll')
    .set({endedAt: new Date(), closedById: viewerId})
    .where('id', '=', closedPoll.pollId)
    .execute()
  await getKysely()
    .updateTable('Poll')
    .set({deletedAt: new Date()})
    .where('id', '=', deletedPoll.pollId)
    .execute()
  const closedCode = getErrorCode(
    await votePoll(viewerAuth, closedPoll.pollClientId, [closedPoll.optionIds[0]!])
  )
  const deletedCode = getErrorCode(
    await votePoll(viewerAuth, deletedPoll.pollClientId, [deletedPoll.optionIds[0]!])
  )
  await getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: new Date()})
    .where('id', '=', discussion.meetingId)
    .execute()
  const endedMeetingCode = getErrorCode(
    await votePoll(viewerAuth, openPoll.pollClientId, [openPoll.optionIds[0]!])
  )

  expect({closedCode, deletedCode, endedMeetingCode}).toEqual({
    closedCode: 'CONFLICT',
    deletedCode: 'CONFLICT',
    endedMeetingCode: 'CONFLICT'
  })
  const storedVotes = await Promise.all(
    [closedPoll, deletedPoll, openPoll].map(({pollId}) => readStoredVotes(pollId))
  )
  expect(storedVotes.flat(2)).toEqual([])
})

test('a vote that waits on a closing poll is CONFLICT once the close lands', async () => {
  const {viewerId, viewerAuth, pollClientId, pollId, optionIds} = await startLonePoll()
  const isVoteWaitingOnPollLock = async () => {
    const {rows} = await sql<{pid: number}>`
      SELECT pid FROM pg_stat_activity
      WHERE wait_event_type = 'Lock' AND query LIKE '%from "Poll"%for update%'
    `.execute(getKysely())
    return rows.length > 0
  }

  const vote = await getKysely()
    .transaction()
    .execute(async (trx) => {
      await trx.selectFrom('Poll').select('id').where('id', '=', pollId).forUpdate().execute()
      await trx
        .updateTable('Poll')
        .set({endedAt: new Date(), closedById: viewerId})
        .where('id', '=', pollId)
        .execute()
      const pendingVote = votePoll(viewerAuth, pollClientId, [optionIds[0]!])
      await waitUntil(isVoteWaitingOnPollLock)
      return {pendingVote}
    })

  expect(getErrorCode(await vote.pendingVote)).toBe('CONFLICT')
  expect(await readStoredVotes(pollId)).toEqual([[], []])
})

test('a choice left over without a title is not offered and the poll still loads', async () => {
  const {discussion, viewerAuth, pollId, optionIds} = await startLonePoll()
  await getKysely().insertInto('PollOption').values({pollId, title: null}).execute()

  const poll = await readPollAs(viewerAuth, discussion.discussionId, pollId)

  expect(poll.options.map(({id}) => id)).toEqual(optionIds)
})

test('a non-member is FORBIDDEN and a malformed poll id is NOT_FOUND', async () => {
  const {discussion, viewerAuth, pollClientId, pollId, optionIds} = await startLonePoll()
  const nonMember = await addTeammate(discussion.teamId)

  const codes = {
    nonMember: getErrorCode(
      await votePoll({bearerToken: nonMember.bearerToken}, pollClientId, [optionIds[0]!])
    ),
    malformedId: getErrorCode(await votePoll(viewerAuth, 'poll:not-a-number', [optionIds[0]!])),
    wrongEntity: getErrorCode(await votePoll(viewerAuth, optionIds[0]!, [optionIds[0]!]))
  }

  expect(codes).toEqual({
    nonMember: 'FORBIDDEN',
    malformedId: 'NOT_FOUND',
    wrongEntity: 'NOT_FOUND'
  })
  expect(await readStoredVotes(pollId)).toEqual([[], []])
})

test('on an open anonymous poll, the payload another member receives has null counts and voters', async () => {
  const discussion = await startCheckInDiscussion()
  const member = await addTeammate(discussion.teamId)
  const joined = await sendPublic({
    query: JOIN_MEETING,
    variables: {meetingId: discussion.meetingId},
    bearerToken: member.bearerToken
  })
  expect(joined.errors).toBeUndefined()
  const {pollClientId, optionIds} = await createPollIn(discussion, {isAnonymous: true})
  const [ownerChoiceId, memberChoiceId] = optionIds
  const memberVote = await votePoll({bearerToken: member.bearerToken}, pollClientId, [
    memberChoiceId!
  ])
  expect(memberVote.errors).toBeUndefined()
  const memberStream = await subscribeToNotifications(
    member.bearerToken,
    `
      subscription PollVotes {
        meetingSubscription(meetingId: "${discussion.meetingId}") {
          fieldName
          VotePollPayload {
            ${VOTE_POLL_FIELDS}
          }
        }
      }
    `
  )

  const vote = await votePoll({cookie: discussion.cookie}, pollClientId, [ownerChoiceId!])
  const message = await memberStream.waitFor(
    ({payload}) => !!payload?.data?.meetingSubscription?.VotePollPayload
  )
  memberStream.socket.close()

  expect(vote.errors).toBeUndefined()
  expect(vote.data.votePoll.poll.options.map(({voters}: {voters: unknown}) => voters)).toEqual([
    null,
    null
  ])
  const publishedPoll = message.payload.data.meetingSubscription.VotePollPayload.poll
  expect(publishedPoll.id).toBe(pollClientId)
  expect(publishedPoll.viewerOptionIds).toEqual([memberChoiceId])
  expect(publishedPoll.voters.map(({id}: {id: string}) => id)).toEqual(
    [discussion.userId, member.userId].sort()
  )
  expect(
    publishedPoll.options.map(
      ({voteCount, voteUserIds, voters}: PollAsSeen['options'][number]) => ({
        voteCount,
        voteUserIds,
        voters
      })
    )
  ).toEqual([
    {voteCount: null, voteUserIds: [], voters: null},
    {voteCount: null, voteUserIds: [], voters: null}
  ])
})

const POLL_ACTION_FIELDS = `
  poll {
    id
    title
    closedAt
    closedBy {
      id
    }
    deletedAt
    viewerOptionIds
    voters {
      id
    }
    options {
      id
      voteCount
    }
  }
`

const CLOSE_POLL = `
  mutation ClosePoll($pollId: ID!) {
    closePoll(pollId: $pollId) {
      ${POLL_ACTION_FIELDS}
    }
  }
`

const DELETE_POLL = `
  mutation DeletePoll($pollId: ID!) {
    deletePoll(pollId: $pollId) {
      ${POLL_ACTION_FIELDS}
    }
  }
`

const closePoll = (viewerAuth: ViewerAuth, pollId: string) =>
  sendPublic({query: CLOSE_POLL, variables: {pollId}, ...viewerAuth})

const deletePoll = (viewerAuth: ViewerAuth, pollId: string) =>
  sendPublic({query: DELETE_POLL, variables: {pollId}, ...viewerAuth})

const readStoredPoll = (pollId: number) =>
  getKysely()
    .selectFrom('Poll')
    .select(['endedAt', 'closedById', 'deletedAt'])
    .where('id', '=', pollId)
    .executeTakeFirstOrThrow()

const startMeetingWithMembers = async () => {
  const discussion = await startCheckInDiscussion()
  const [author, bystander] = await Promise.all([
    addTeammate(discussion.teamId),
    addTeammate(discussion.teamId)
  ])
  const joins = await Promise.all(
    [author, bystander].map(({bearerToken}) =>
      sendPublic({query: JOIN_MEETING, variables: {meetingId: discussion.meetingId}, bearerToken})
    )
  )
  joins.forEach((joined) => expect(joined.errors).toBeUndefined())
  const authorPoll = async (threadSortOrder: number, overrides: Record<string, unknown> = {}) => {
    const created = await createPoll(
      {discussionId: discussion.discussionId, bearerToken: author.bearerToken},
      {threadSortOrder, ...overrides}
    )
    expect(created.errors).toBeUndefined()
    const pollClientId: string = created.data.createPoll.poll.id
    const pollId = CipherId.fromClient(pollClientId)[0]
    return {pollClientId, pollId, optionIds: await readOptionIds(pollId)}
  }
  return {
    discussion,
    facilitatorId: discussion.userId,
    facilitatorAuth: {cookie: discussion.cookie},
    authorId: author.userId,
    authorAuth: {bearerToken: author.bearerToken},
    bystanderId: bystander.userId,
    bystanderAuth: {bearerToken: bystander.bearerToken},
    authorPoll
  }
}

test('the author and the facilitator can close; another member is FORBIDDEN', async () => {
  const {facilitatorId, facilitatorAuth, authorId, authorAuth, bystanderAuth, authorPoll} =
    await startMeetingWithMembers()
  const closedByAuthor = await authorPoll(1)
  const closedByFacilitator = await authorPoll(2)
  const keptOpen = await authorPoll(3)

  const authorClose = await closePoll(authorAuth, closedByAuthor.pollClientId)
  const facilitatorClose = await closePoll(facilitatorAuth, closedByFacilitator.pollClientId)
  const bystanderClose = await closePoll(bystanderAuth, keptOpen.pollClientId)

  expect(authorClose.errors).toBeUndefined()
  expect(authorClose.data.closePoll.poll.closedAt).not.toBeNull()
  expect(authorClose.data.closePoll.poll.closedBy).toEqual({id: authorId})
  expect(facilitatorClose.errors).toBeUndefined()
  expect(facilitatorClose.data.closePoll.poll.closedBy).toEqual({id: facilitatorId})
  expect(getErrorCode(bystanderClose)).toBe('FORBIDDEN')
  expect(await readStoredPoll(keptOpen.pollId)).toEqual({
    endedAt: null,
    closedById: null,
    deletedAt: null
  })
})

test('the author and the facilitator can delete; another member is FORBIDDEN', async () => {
  const {facilitatorAuth, authorAuth, bystanderAuth, authorPoll} = await startMeetingWithMembers()
  const deletedByAuthor = await authorPoll(1)
  const deletedByFacilitator = await authorPoll(2)
  const kept = await authorPoll(3)

  const authorDelete = await deletePoll(authorAuth, deletedByAuthor.pollClientId)
  const facilitatorDelete = await deletePoll(facilitatorAuth, deletedByFacilitator.pollClientId)
  const bystanderDelete = await deletePoll(bystanderAuth, kept.pollClientId)

  expect(authorDelete.errors).toBeUndefined()
  expect(facilitatorDelete.errors).toBeUndefined()
  expect(getErrorCode(bystanderDelete)).toBe('FORBIDDEN')
  expect((await readStoredPoll(deletedByFacilitator.pollId)).deletedAt).not.toBeNull()
  expect((await readStoredPoll(kept.pollId)).deletedAt).toBeNull()
})

test('an author who left the meeting is FORBIDDEN; a malformed poll id is NOT_FOUND', async () => {
  const {discussion, authorId, authorAuth, authorPoll, facilitatorAuth} =
    await startMeetingWithMembers()
  const {pollClientId, pollId, optionIds} = await authorPoll(1)
  await getKysely()
    .deleteFrom('MeetingMember')
    .where('meetingId', '=', discussion.meetingId)
    .where('userId', '=', authorId)
    .execute()

  const codes = {
    closeAfterLeaving: getErrorCode(await closePoll(authorAuth, pollClientId)),
    deleteAfterLeaving: getErrorCode(await deletePoll(authorAuth, pollClientId)),
    closeMalformed: getErrorCode(await closePoll(facilitatorAuth, 'poll:not-a-number')),
    deleteWrongEntity: getErrorCode(await deletePoll(facilitatorAuth, optionIds[0]!))
  }

  expect(codes).toEqual({
    closeAfterLeaving: 'FORBIDDEN',
    deleteAfterLeaving: 'FORBIDDEN',
    closeMalformed: 'NOT_FOUND',
    deleteWrongEntity: 'NOT_FOUND'
  })
  expect(await readStoredPoll(pollId)).toEqual({endedAt: null, closedById: null, deletedAt: null})
})

test('closing twice is CONFLICT; closing or deleting a deleted poll is CONFLICT', async () => {
  const closedPoll = await startLonePoll({threadSortOrder: 1})
  const {discussion, viewerId, viewerAuth} = closedPoll
  const deletedPoll = await createPollIn(discussion, {threadSortOrder: 2})

  const firstClose = await closePoll(viewerAuth, closedPoll.pollClientId)
  const storedAfterFirstClose = await readStoredPoll(closedPoll.pollId)
  const secondClose = await closePoll(viewerAuth, closedPoll.pollClientId)
  const firstDelete = await deletePoll(viewerAuth, deletedPoll.pollClientId)
  const secondDelete = await deletePoll(viewerAuth, deletedPoll.pollClientId)
  const closeAfterDelete = await closePoll(viewerAuth, deletedPoll.pollClientId)

  expect(firstClose.errors).toBeUndefined()
  expect(storedAfterFirstClose.closedById).toBe(viewerId)
  expect({
    secondClose: getErrorCode(secondClose),
    firstDelete: getErrorCode(firstDelete),
    secondDelete: getErrorCode(secondDelete),
    closeAfterDelete: getErrorCode(closeAfterDelete)
  }).toEqual({
    secondClose: 'CONFLICT',
    firstDelete: undefined,
    secondDelete: 'CONFLICT',
    closeAfterDelete: 'CONFLICT'
  })
  expect(await readStoredPoll(closedPoll.pollId)).toEqual(storedAfterFirstClose)
  expect((await readStoredPoll(deletedPoll.pollId)).endedAt).toBeNull()
})

test('a poll left open when the meeting ended can still be closed', async () => {
  const {discussion, viewerId, viewerAuth, pollClientId, pollId} = await startLonePoll()
  await getKysely()
    .updateTable('NewMeeting')
    .set({endedAt: new Date()})
    .where('id', '=', discussion.meetingId)
    .execute()

  const res = await closePoll(viewerAuth, pollClientId)

  expect(res.errors).toBeUndefined()
  expect(res.data.closePoll.poll.closedAt).not.toBeNull()
  const storedPoll = await readStoredPoll(pollId)
  expect(storedPoll.endedAt).not.toBeNull()
  expect(storedPoll.closedById).toBe(viewerId)
})

const endCheckIn = (meetingId: string, cookie: string) =>
  sendPublic({query: END_CHECK_IN, variables: {meetingId}, cookie})

test('ending the check-in closes its open poll with no closer', async () => {
  const {discussion, viewerAuth, pollId} = await startLonePoll()

  const ended = await endCheckIn(discussion.meetingId, discussion.cookie)

  expect(ended.errors).toBeUndefined()
  const poll = await readPollAs(viewerAuth, discussion.discussionId, pollId)
  expect(poll.closedAt).not.toBeNull()
  expect(poll.closedBy).toBeNull()
  const storedPoll = await readStoredPoll(pollId)
  expect(storedPoll.endedAt).not.toBeNull()
  expect(storedPoll.closedById).toBeNull()
})

test('ending the meeting leaves a deleted poll and an already closed poll as they were', async () => {
  const closedPoll = await startLonePoll({threadSortOrder: 1})
  const {discussion, viewerAuth} = closedPoll
  const deletedPoll = await createPollIn(discussion, {threadSortOrder: 2})
  const openPoll = await createPollIn(discussion, {threadSortOrder: 3})
  expect((await closePoll(viewerAuth, closedPoll.pollClientId)).errors).toBeUndefined()
  expect((await deletePoll(viewerAuth, deletedPoll.pollClientId)).errors).toBeUndefined()
  const storedClosedBefore = await readStoredPoll(closedPoll.pollId)
  const storedDeletedBefore = await readStoredPoll(deletedPoll.pollId)

  const ended = await endCheckIn(discussion.meetingId, discussion.cookie)

  expect(ended.errors).toBeUndefined()
  expect(await readStoredPoll(closedPoll.pollId)).toEqual(storedClosedBefore)
  expect(await readStoredPoll(deletedPoll.pollId)).toEqual(storedDeletedBefore)
  expect(storedClosedBefore.closedById).toBe(discussion.userId)
  expect(storedDeletedBefore.endedAt).toBeNull()
  expect((await readStoredPoll(openPoll.pollId)).endedAt).not.toBeNull()
})

test('ending the meeting tells another member that its open poll closed', async () => {
  const {discussion, bystanderAuth, authorPoll} = await startMeetingWithMembers()
  const {pollClientId} = await authorPoll(1)
  const bystanderStream = await subscribeToNotifications(
    bystanderAuth.bearerToken,
    `
      subscription PollClosedByMeetingEnd {
        meetingSubscription(meetingId: "${discussion.meetingId}") {
          fieldName
          ClosePollPayload {
            ${POLL_ACTION_FIELDS}
          }
        }
      }
    `
  )

  const ended = await endCheckIn(discussion.meetingId, discussion.cookie)
  const closeMessage = await bystanderStream.waitFor(
    ({payload}) => !!payload?.data?.meetingSubscription?.ClosePollPayload
  )
  bystanderStream.socket.close()

  expect(ended.errors).toBeUndefined()
  const closedPoll = closeMessage.payload.data.meetingSubscription.ClosePollPayload.poll
  expect(closedPoll.id).toBe(pollClientId)
  expect(closedPoll.closedAt).not.toBeNull()
  expect(closedPoll.closedBy).toBeNull()
  expect(closedPoll.options.map(({voteCount}: {voteCount: number}) => voteCount)).toEqual([0, 0])
})

test('after closing, every member sees counts', async () => {
  const {
    discussion,
    facilitatorId,
    facilitatorAuth,
    authorId,
    authorAuth,
    bystanderAuth,
    authorPoll
  } = await startMeetingWithMembers()
  const {pollClientId, pollId, optionIds} = await authorPoll(1, {hideResults: true})
  const vote = await votePoll(authorAuth, pollClientId, [optionIds[0]!])
  expect(vote.errors).toBeUndefined()
  const countsBeforeClose = (await readPollAs(authorAuth, discussion.discussionId, pollId)).options
  const close = await closePoll(facilitatorAuth, pollClientId)
  expect(close.errors).toBeUndefined()

  const pollsAfterClose = await Promise.all(
    [facilitatorAuth, authorAuth, bystanderAuth].map((viewerAuth) =>
      readPollAs(viewerAuth, discussion.discussionId, pollId)
    )
  )

  expect(countsBeforeClose.map(({voteCount}) => voteCount)).toEqual([null, null])
  pollsAfterClose.forEach((poll) => {
    expect(poll.options.map(({voteCount}) => voteCount)).toEqual([1, 0])
    expect(poll.options[0]!.voters?.map(({id}) => id)).toEqual([authorId])
    expect(poll.closedBy).toEqual({id: facilitatorId})
  })
})

test('delete hides a poll with no replies from the thread', async () => {
  const {discussion, viewerId, viewerAuth, pollClientId, pollId, optionIds} = await startLonePoll()
  const vote = await votePoll(viewerAuth, pollClientId, [optionIds[0]!])
  expect(vote.errors).toBeUndefined()

  const res = await deletePoll(viewerAuth, pollClientId)
  const thread = await readThreadAs(viewerAuth, discussion.discussionId)

  expect(res.errors).toBeUndefined()
  const deletedPoll = res.data.deletePoll.poll
  expect(deletedPoll.id).toBe(pollClientId)
  expect(deletedPoll.deletedAt).not.toBeNull()
  expect({
    title: deletedPoll.title,
    options: deletedPoll.options,
    voters: deletedPoll.voters,
    viewerOptionIds: deletedPoll.viewerOptionIds
  }).toEqual({title: '[deleted]', options: [], voters: [], viewerOptionIds: []})
  expect(thread).toEqual([])
  expect(await readStoredVotes(pollId)).toEqual([[viewerId], []])
})

test('a deleted poll with a reply still shows in the thread as deleted', async () => {
  const {discussion, viewerAuth, pollClientId} = await startLonePoll()
  const replyId = await replyTo(discussion, pollClientId)

  const res = await deletePoll(viewerAuth, pollClientId)
  const thread = await readThreadAs(viewerAuth, discussion.discussionId)

  expect(res.errors).toBeUndefined()
  expect(
    thread.map(({id, title, replies, deletedAt}) => ({
      id,
      title,
      replies,
      isDeleted: deletedAt !== null
    }))
  ).toEqual([
    {
      id: pollClientId,
      title: '[deleted]',
      replies: [{__typename: 'Comment', id: replyId}],
      isDeleted: true
    }
  ])
})

test('another member receives the close and the delete on the meeting channel', async () => {
  const {discussion, facilitatorAuth, bystanderAuth, authorPoll} = await startMeetingWithMembers()
  const {pollClientId} = await authorPoll(1)
  const bystanderStream = await subscribeToNotifications(
    bystanderAuth.bearerToken,
    `
      subscription PollActions {
        meetingSubscription(meetingId: "${discussion.meetingId}") {
          fieldName
          ClosePollPayload {
            ${POLL_ACTION_FIELDS}
          }
          DeletePollPayload {
            ${POLL_ACTION_FIELDS}
          }
        }
      }
    `
  )

  const close = await closePoll(facilitatorAuth, pollClientId)
  const closeMessage = await bystanderStream.waitFor(
    ({payload}) => !!payload?.data?.meetingSubscription?.ClosePollPayload
  )
  const remove = await deletePoll(facilitatorAuth, pollClientId)
  const deleteMessage = await bystanderStream.waitFor(
    ({payload}) => !!payload?.data?.meetingSubscription?.DeletePollPayload
  )
  bystanderStream.socket.close()

  expect(close.errors).toBeUndefined()
  expect(remove.errors).toBeUndefined()
  const closedPoll = closeMessage.payload.data.meetingSubscription.ClosePollPayload.poll
  expect(closedPoll.id).toBe(pollClientId)
  expect(closedPoll.closedAt).not.toBeNull()
  expect(closedPoll.options.map(({voteCount}: {voteCount: number}) => voteCount)).toEqual([0, 0])
  const deletedPoll = deleteMessage.payload.data.meetingSubscription.DeletePollPayload.poll
  expect(deletedPoll.id).toBe(pollClientId)
  expect(deletedPoll.title).toBe('[deleted]')
})

test('the summary page lists the polls the meeting ended with and leaves out a deleted one', async () => {
  const {discussion, viewerAuth, pollClientId, optionIds} = await startLonePoll({
    title: 'Where to eat?',
    options: [{title: 'Tacos'}, {title: 'Ramen'}, {title: 'Pizza'}]
  })
  const deletedPoll = await createPollIn(discussion, {threadSortOrder: 2})
  expect((await votePoll(viewerAuth, pollClientId, [optionIds[0]!])).errors).toBeUndefined()
  expect((await deletePoll(viewerAuth, deletedPoll.pollClientId)).errors).toBeUndefined()
  expect((await endCheckIn(discussion.meetingId, discussion.cookie)).errors).toBeUndefined()

  const dataLoader = getNewDataLoader('polls.test')
  const blocks = await getPollBlocks(discussion.meetingId, dataLoader)
  dataLoader.dispose()

  expect(JSON.stringify(blocks)).not.toContain(discussion.userId)
  const [heading, question, choices] = blocks
  expect(heading?.content?.[0]?.text).toBe('1 Poll')
  expect(question?.content?.[0]?.text).toBe('Where to eat?')
  expect(
    choices?.content?.map(({content}) => {
      const textNode = content?.[0]?.content?.[0]
      return [textNode?.text, textNode?.marks?.[0]?.type]
    })
  ).toEqual([
    ['Tacos · 1 vote (100%)', 'bold'],
    ['Ramen · 0 votes (0%)', undefined],
    ['Pizza · 0 votes (0%)', undefined]
  ])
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
    {node: {id: CipherId.toClient(pollId, 'poll'), createdBy: null, createdByUser: null}}
  ])
  expect(poll.options.map(({voteCount}) => voteCount)).toEqual([1, 1])
  expect(poll.voters.map(({id}) => id).sort()).toEqual([viewerId, secondTeammateId].sort())
  const optionUpdates = await getKysely()
    .selectFrom('PollOption')
    .select('updatedAt')
    .where('pollId', '=', pollId)
    .execute()
  expect(new Set(optionUpdates.map(({updatedAt}) => updatedAt.getTime())).size).toBe(1)
})
