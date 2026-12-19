import dayjs from 'dayjs'
import MeetingSeriesId from 'parabol-client/shared/gqlIds/MeetingSeriesId'
import {toDateTime} from 'parabol-client/shared/rruleUtil'
import AuthToken from '../database/types/AuthToken'
import generateUID from '../generateUID'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import {sendPublic, signUp} from './common'

type Member = Awaited<ReturnType<typeof signUp>>
type EndResponse = Awaited<ReturnType<typeof sendPublic>>

const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const immediateRrule = () => {
  const start = dayjs().utc().add(5, 'second')
  return `DTSTART;TZID=UTC:${toDateTime(start, 'UTC')}
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=${WEEKDAY_CODES[start.day()]}`
}

const paragraph = (text: string) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]})

const START_SPRINT_POKER = `
  mutation StartSprintPoker($teamId: ID!) {
    startSprintPoker(teamId: $teamId) {
      meetingId
    }
  }
`

const START_RETROSPECTIVE = `
  mutation StartRetrospective($teamId: ID!) {
    startRetrospective(teamId: $teamId) {
      meeting {
        id
        phases {
          ... on ReflectPhase {
            reflectPrompts {
              id
            }
          }
        }
      }
    }
  }
`

const CREATE_REFLECTION = `
  mutation CreateReflection($input: CreateReflectionInput!) {
    createReflection(input: $input) {
      ... on CreateReflectionPayload {
        reflectionId
      }
    }
  }
`

const START_CHECK_IN = `
  mutation StartCheckIn($teamId: ID!) {
    startCheckIn(teamId: $teamId) {
      meeting {
        id
      }
    }
  }
`

const END_CHECK_IN = `
  mutation EndCheckIn($meetingId: ID!) {
    endCheckIn(meetingId: $meetingId) {
      __typename
    }
  }
`

const START_TEAM_HEALTH = `
  mutation StartTeamHealth($teamIds: [ID!]!, $templateId: ID!) {
    startTeamHealth(teamIds: $teamIds, templateId: $templateId) {
      meetings {
        id
      }
    }
  }
`

const END_SPRINT_POKER = `
  mutation EndSprintPoker($meetingId: ID!) {
    endSprintPoker(meetingId: $meetingId) {
      __typename
    }
  }
`

const END_RETROSPECTIVE = `
  mutation EndRetrospective($meetingId: ID!) {
    endRetrospective(meetingId: $meetingId) {
      __typename
    }
  }
`

const START_TEAM_PROMPT = `
  mutation StartTeamPrompt($teamId: ID!) {
    startTeamPrompt(teamId: $teamId) {
      meeting {
        id
      }
    }
  }
`

const END_TEAM_PROMPT = `
  mutation EndTeamPrompt($meetingId: ID!) {
    endTeamPrompt(meetingId: $meetingId) {
      __typename
    }
  }
`

const END_TEAM_HEALTH = `
  mutation EndTeamHealth($meetingId: ID!) {
    endTeamHealth(meetingId: $meetingId) {
      __typename
    }
  }
`

const START_RETRO = `
  mutation StartRetro($teamId: ID!, $rrule: RRule) {
    startRetrospective(teamId: $teamId, rrule: $rrule) {
      meeting {
        id
        meetingSeries {
          id
        }
      }
    }
  }
`

const START_SERIES_NOW = `
  mutation StartMeetingSeriesNow($meetingSeriesId: ID!) {
    startMeetingSeriesNow(meetingSeriesId: $meetingSeriesId) {
      meeting {
        id
      }
    }
  }
`

const meetingKinds: {
  meetingType: string
  endQuery: string
  start: (owner: Member) => Promise<string>
}[] = [
  {
    meetingType: 'retrospective',
    endQuery: END_RETROSPECTIVE,
    start: async (owner) => {
      const started = await sendPublic({
        query: START_RETROSPECTIVE,
        variables: {teamId: owner.teamId},
        cookie: owner.cookie
      })
      expect(started.errors).toBeUndefined()
      return started.data.startRetrospective.meeting.id
    }
  },
  {
    meetingType: 'action',
    endQuery: END_CHECK_IN,
    start: async (owner) => {
      const started = await sendPublic({
        query: START_CHECK_IN,
        variables: {teamId: owner.teamId},
        cookie: owner.cookie
      })
      expect(started.errors).toBeUndefined()
      return started.data.startCheckIn.meeting.id
    }
  },
  {
    meetingType: 'poker',
    endQuery: END_SPRINT_POKER,
    start: async (owner) => {
      const started = await sendPublic({
        query: START_SPRINT_POKER,
        variables: {teamId: owner.teamId},
        cookie: owner.cookie
      })
      expect(started.errors).toBeUndefined()
      return started.data.startSprintPoker.meetingId
    }
  },
  {
    meetingType: 'teamPrompt',
    endQuery: END_TEAM_PROMPT,
    start: async (owner) => {
      const started = await sendPublic({
        query: START_TEAM_PROMPT,
        variables: {teamId: owner.teamId},
        cookie: owner.cookie
      })
      expect(started.errors).toBeUndefined()
      return started.data.startTeamPrompt.meeting.id
    }
  },
  {
    meetingType: 'teamHealth',
    endQuery: END_TEAM_HEALTH,
    start: async (owner) => {
      const started = await sendPublic({
        query: START_TEAM_HEALTH,
        variables: {teamIds: [owner.teamId], templateId: 'googleProjectAristotleTemplate'},
        cookie: owner.cookie
      })
      expect(started.errors).toBeUndefined()
      return started.data.startTeamHealth.meetings[0].id
    }
  }
]

const countRows = async (count: Promise<{count: string | number | bigint}>) =>
  Number((await count).count)

const countEndRows = async (meetingId: string) => {
  const pg = getKysely()
  const [summaryPages, timelineEvents, discussions] = await Promise.all([
    countRows(
      pg
        .selectFrom('Page')
        .select(({fn}) => fn.countAll().as('count'))
        .where('summaryMeetingId', '=', meetingId)
        .executeTakeFirstOrThrow()
    ),
    countRows(
      pg
        .selectFrom('TimelineEvent')
        .select(({fn}) => fn.countAll().as('count'))
        .where('meetingId', '=', meetingId)
        .executeTakeFirstOrThrow()
    ),
    countRows(
      pg
        .selectFrom('Discussion')
        .select(({fn}) => fn.countAll().as('count'))
        .where('meetingId', '=', meetingId)
        .executeTakeFirstOrThrow()
    )
  ])
  return {summaryPages, timelineEvents, discussions}
}

const endTwiceAtOnce = (endQuery: string, meetingId: string, cookie: string) =>
  Promise.all([
    sendPublic({query: endQuery, variables: {meetingId}, cookie}),
    sendPublic({query: endQuery, variables: {meetingId}, cookie})
  ])

const expectOneEndAndOneConflict = (responses: EndResponse[]) => {
  const conflicts = responses.filter(({errors}) => errors)
  expect(responses.length - conflicts.length).toBe(1)
  expect(conflicts).toMatchObject([
    {errors: [{message: 'Meeting already ended', extensions: {code: 'CONFLICT'}}]}
  ])
}

const selectEndedAt = async (meetingId: string) =>
  (
    await getKysely()
      .selectFrom('NewMeeting')
      .select('endedAt')
      .where('id', '=', meetingId)
      .executeTakeFirstOrThrow()
  ).endedAt

const selectSummaryTitle = async (meetingId: string) =>
  (
    await getKysely()
      .selectFrom('Page')
      .select('title')
      .where('summaryMeetingId', '=', meetingId)
      .executeTakeFirstOrThrow()
  ).title

test.each(meetingKinds)(
  'two ends of one $meetingType at once end it once',
  async ({start, endQuery}) => {
    const owner = await signUp()
    const meetingId = await start(owner)
    expectOneEndAndOneConflict(await endTwiceAtOnce(endQuery, meetingId, owner.cookie))
    expect(await selectEndedAt(meetingId)).not.toBeNull()
    expect(await countEndRows(meetingId)).toMatchObject({summaryPages: 1, timelineEvents: 1})
    expect(await selectSummaryTitle(meetingId)).not.toContain('Invalid')
  },
  60000
)

const insertOpenPoll = async (meetingId: string, teamId: string, userId: string) => {
  const pg = getKysely()
  const discussionId = generateUID()
  await pg
    .insertInto('Discussion')
    .values({
      id: discussionId,
      meetingId,
      teamId,
      discussionTopicType: 'teamPromptResponse',
      discussionTopicId: generateUID()
    })
    .execute()
  const {id} = await pg
    .insertInto('Poll')
    .values({
      createdById: userId,
      teamId,
      meetingId,
      discussionId,
      threadSortOrder: 1,
      title: 'Ship it on Friday?'
    })
    .returning('id')
    .executeTakeFirstOrThrow()
  return id
}

test.each(meetingKinds)(
  'ending a $meetingType closes its open poll with no closer',
  async ({start, endQuery}) => {
    const owner = await signUp()
    const meetingId = await start(owner)
    const pollId = await insertOpenPoll(meetingId, owner.teamId, owner.userId)
    const ended = await sendPublic({query: endQuery, variables: {meetingId}, cookie: owner.cookie})
    expect(ended.errors).toBeUndefined()
    const poll = await getKysely()
      .selectFrom('Poll')
      .select(['endedAt', 'closedById'])
      .where('id', '=', pollId)
      .executeTakeFirstOrThrow()
    expect(poll.endedAt).not.toBeNull()
    expect(poll.closedById).toBeNull()
  },
  60000
)

test.each(meetingKinds)(
  'ends a meeting of type $meetingType even when its summary page cannot be written',
  async ({start, endQuery}) => {
    const owner = await signUp()
    const outsider = await signUp()
    const meetingId = await start(owner)
    const bearerToken = encodeAuthToken(
      new AuthToken({sub: outsider.userId, tms: [outsider.teamId], rol: 'su'})
    )
    const ended = await sendPublic({query: endQuery, variables: {meetingId}, bearerToken})
    expect(ended.errors).toBeUndefined()
    expect(await selectEndedAt(meetingId)).not.toBeNull()
    expect(await countEndRows(meetingId)).toMatchObject({summaryPages: 0, timelineEvents: 1})
  },
  60000
)

test('two ends of a retro in its vote phase at once create one set of discussions', async () => {
  const owner = await signUp()
  const started = await sendPublic({
    query: START_RETROSPECTIVE,
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })
  expect(started.errors).toBeUndefined()
  const {id: meetingId, phases} = started.data.startRetrospective.meeting
  const [prompt] = phases.flatMap(
    ({reflectPrompts}: {reflectPrompts?: {id: string}[]}) => reflectPrompts ?? []
  )
  for (const text of ['Went well', 'Went badly']) {
    const created = await sendPublic({
      query: CREATE_REFLECTION,
      variables: {input: {content: paragraph(text), meetingId, promptId: prompt.id, sortOrder: 0}},
      cookie: owner.cookie
    })
    expect(created.errors).toBeUndefined()
  }
  const pg = getKysely()
  const meeting = await pg
    .selectFrom('NewMeeting')
    .select('phases')
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  const meetingPhases = meeting.phases as {phaseType: string; stages: {id: string}[]}[]
  const voteStage = meetingPhases.find(({phaseType}) => phaseType === 'vote')!.stages[0]!
  await pg
    .updateTable('NewMeeting')
    .set({facilitatorStageId: voteStage.id})
    .where('id', '=', meetingId)
    .execute()

  expectOneEndAndOneConflict(await endTwiceAtOnce(END_RETROSPECTIVE, meetingId, owner.cookie))
  expect(await countEndRows(meetingId)).toEqual({
    summaryPages: 1,
    timelineEvents: 1,
    discussions: 2
  })
}, 60000)

test('starting a series now while its retro is being ended sends one summary and starts the next retro', async () => {
  const owner = await signUp()
  const started = await sendPublic({
    query: START_RETRO,
    variables: {teamId: owner.teamId, rrule: immediateRrule()},
    cookie: owner.cookie
  })
  expect(started.errors).toBeUndefined()
  const {id: meetingId, meetingSeries} = started.data.startRetrospective.meeting
  const meetingSeriesId = meetingSeries.id as string

  const [ended, startedNow] = await Promise.all([
    sendPublic({query: END_RETROSPECTIVE, variables: {meetingId}, cookie: owner.cookie}),
    sendPublic({query: START_SERIES_NOW, variables: {meetingSeriesId}, cookie: owner.cookie})
  ])

  expect(startedNow.errors).toBeUndefined()
  expect(startedNow.data.startMeetingSeriesNow.meeting.id).not.toBe(meetingId)
  expect([undefined, 'CONFLICT']).toContain(ended.errors?.[0]?.extensions?.code)
  expect(await selectEndedAt(meetingId)).not.toBeNull()
  expect(await countEndRows(meetingId)).toMatchObject({summaryPages: 1, timelineEvents: 1})
  const seriesMeetings = await getKysely()
    .selectFrom('NewMeeting')
    .select(['id', 'endedAt'])
    .where('meetingSeriesId', '=', MeetingSeriesId.split(meetingSeriesId))
    .execute()
  expect(seriesMeetings).toHaveLength(2)
  expect(seriesMeetings.filter(({endedAt}) => !endedAt).map(({id}) => id)).toEqual([
    startedNow.data.startMeetingSeriesNow.meeting.id
  ])
}, 60000)
