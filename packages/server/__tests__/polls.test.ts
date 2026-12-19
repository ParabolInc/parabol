import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {Polls} from 'parabol-client/types/constEnums'
import getKysely from '../postgres/getKysely'
import {addTeammate, sendPublic, signUp} from './common'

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
  const teammateOutsideMeeting = await addTeammate(teamId)
  return {cookie, userId, teamId, meetingId, discussionId, teammateOutsideMeeting}
}

type CheckInDiscussion = Awaited<ReturnType<typeof startCheckInDiscussion>>

const createPoll = (
  {cookie, discussionId}: Pick<CheckInDiscussion, 'cookie' | 'discussionId'>,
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
    cookie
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
  const {poll} = res.data.createPoll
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
  const {bearerToken} = discussion.teammateOutsideMeeting

  const res = await sendPublic({
    query: CREATE_POLL,
    variables: {
      newPoll: {
        discussionId: discussion.discussionId,
        threadSortOrder: 1,
        title: 'Should we hire a designer?',
        options: [{title: 'Yes'}, {title: 'No'}]
      }
    },
    bearerToken
  })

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
