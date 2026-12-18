jest.mock('../graphql/public/rootSchema', () => ({
  __esModule: true,
  default: {},
  githubRequest: jest.fn(),
  gitlabRequest: jest.fn(),
  linearRequest: jest.fn()
}))

jest.mock('../email/sendSummaryEmail', () => ({
  sendSummaryEmail: jest.fn().mockResolvedValue(undefined)
}))

jest.mock('../hocusPocus', () => ({
  redisHocusPocus: {handleEvent: async () => {}, lockDocument: async () => () => {}},
  hocuspocus: {
    openDirectConnection: async () => ({transact: async () => {}, disconnect: async () => {}})
  }
}))

jest.mock('../utils/embeddingResponder', () => ({embeddingResponder: {}}))

jest.mock('../graphql/mutations/helpers/notifications/IntegrationNotifier', () => ({
  IntegrationNotifier: {endMeeting: jest.fn().mockResolvedValue(undefined)}
}))

jest.mock('../../client/shared/meetings/idleThresholds', () => ({
  get IDLE_DAYS_TO_MARK() {
    return idleDaysToMark
  },
  get AUTO_END_GRACE_DAYS() {
    return autoEndGraceDays
  }
}))

import {
  GraphQLObjectType,
  type GraphQLResolveInfo,
  GraphQLSchema,
  GraphQLString,
  graphql
} from 'graphql'
import {type RawBuilder, sql} from 'kysely'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import AuthToken from '../database/types/AuthToken'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import {sendSummaryEmail} from '../email/sendSummaryEmail'
import generateUID from '../generateUID'
import claimMeetingEnd from '../graphql/mutations/helpers/claimMeetingEnd'
import {IntegrationNotifier} from '../graphql/mutations/helpers/notifications/IntegrationNotifier'
import safeEndCheckIn from '../graphql/mutations/helpers/safeEndCheckIn'
import safeEndRetrospective from '../graphql/mutations/helpers/safeEndRetrospective'
import safeEndTeamPrompt from '../graphql/mutations/helpers/safeEndTeamPrompt'
import {
  endMarkedMeetings,
  markIdleMeetings,
  SWEEP_BATCH_SIZE
} from '../graphql/mutations/helpers/sweepIdleMeetings'
import touchMeetingActivity from '../graphql/mutations/helpers/touchMeetingActivity'
import getKysely from '../postgres/getKysely'
import {selectNewMeetings, selectTasks} from '../postgres/select'
import getPubSub from '../utils/getPubSub'
import getRedis from '../utils/getRedis'
import {Logger} from '../utils/Logger'
import {sendIntranet, sendPublic, signUp} from './common'

let idleDaysToMark = 60
let autoEndGraceDays = 30

type Member = Awaited<ReturnType<typeof signUp>>
type MeetingTypeEnum = 'action' | 'poker' | 'retrospective' | 'teamHealth' | 'teamPrompt'

const daysAgo = (days: number) => sql<Date>`now() - ${days}::int * interval '1 day'`
const daysFromNow = (days: number) => sql<Date>`now() + ${days}::int * interval '1 day'`

const paragraph = (text: string) =>
  JSON.stringify({type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]})

type IdleClock = {
  lastActivityAt?: RawBuilder<Date>
  autoEndsAt?: RawBuilder<Date> | null
  scheduledEndTime?: RawBuilder<Date> | null
  endedAt?: RawBuilder<Date>
}

const setIdleClock = (meetingId: string, clock: IdleClock) =>
  getKysely().updateTable('NewMeeting').set(clock).where('id', '=', meetingId).execute()

// A row with no phases stands in for a meeting whose contents the sweep never reads. The end phase
// cannot run on one, so only the mark phase and the end phase's filters are tested with these
const seedBareMeeting = async (teamId: string, clock: IdleClock) => {
  const meetingId = `${teamId}::${generateUID()}`
  await getKysely()
    .insertInto('NewMeeting')
    .values({
      id: meetingId,
      teamId,
      facilitatorStageId: generateUID(),
      meetingCount: 0,
      meetingNumber: 1,
      meetingType: 'retrospective',
      name: 'Retro #1',
      phases: '[]',
      ...clock
    })
    .execute()
  return meetingId
}

const getMeetingClock = (meetingId: string) =>
  getKysely()
    .selectFrom('NewMeeting')
    .select(['autoEndsAt', 'endedAt', 'summaryPageId', 'summarySentAt'])
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()

const getAutoEndsAt = async (meetingId: string) => (await getMeetingClock(meetingId)).autoEndsAt

const getEndedAt = async (meetingId: string) => (await getMeetingClock(meetingId)).endedAt

const withGraceDays = async (graceDays: number, run: () => Promise<unknown>) => {
  autoEndGraceDays = graceDays
  try {
    await run()
  } finally {
    autoEndGraceDays = 30
  }
}

const getResolveInfo = async () => {
  const captured: GraphQLResolveInfo[] = []
  const schema = new GraphQLSchema({
    query: new GraphQLObjectType({
      name: 'Query',
      fields: {
        probe: {
          type: GraphQLString,
          resolve: (_source, _args, _context, info) => {
            captured.push(info)
            return null
          }
        }
      }
    })
  })
  await graphql({schema, source: '{probe}'})
  return captured[0]!
}

// Postgres re-evaluates a blocked UPDATE's WHERE against the row version the lock holder committed,
// so holding the row and rescuing it while the sweep's write waits is the select-then-write window
const waitForBlockedWrite = async (queryFragment: string) => {
  const pg = getKysely()
  for (let attempt = 0; attempt < 250; attempt++) {
    const {rows} = await sql<{blocked: number}>`
      SELECT count(*)::int AS blocked FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND query ILIKE ${`%${queryFragment}%`}
    `.execute(pg)
    if (rows[0]!.blocked > 0) return
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error(`no write blocked on the locked row: ${queryFragment}`)
}

const START_CHECK_IN = `
  mutation StartCheckIn($teamId: ID!) {
    startCheckIn(teamId: $teamId) {
      meeting {
        id
      }
    }
  }
`

const START_RETROSPECTIVE = `
  mutation StartRetrospective($teamId: ID!) {
    startRetrospective(teamId: $teamId) {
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

const CREATE_TASK = `
  mutation CreateTask($newTask: CreateTaskInput!) {
    createTask(newTask: $newTask) {
      task {
        id
      }
    }
  }
`

const START_SPRINT_POKER = `
  mutation StartSprintPoker($teamId: ID!) {
    startSprintPoker(teamId: $teamId) {
      meetingId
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

const START_TEAM_HEALTH = `
  mutation StartTeamHealth($teamIds: [ID!]!, $templateId: ID!) {
    startTeamHealth(teamIds: $teamIds, templateId: $templateId) {
      meetings {
        id
      }
    }
  }
`

const PROCESS_RECURRENCE = `
  mutation {
    processRecurrence {
      idleMeetingsMarked
      idleMeetingsEnded
    }
  }
`

const send = async (cookie: string, query: string, variables: Record<string, unknown>) => {
  const res = await sendPublic({query, variables, cookie})
  expect(res.errors).toBeUndefined()
  return res.data
}

const startRetro = async (owner: Member) => {
  const data = await send(owner.cookie, START_RETROSPECTIVE, {teamId: owner.teamId})
  return data.startRetrospective.meeting.id as string
}

const startMeeting = async (owner: Member, meetingType: MeetingTypeEnum) => {
  const {cookie, teamId} = owner
  switch (meetingType) {
    case 'action':
      return (await send(cookie, START_CHECK_IN, {teamId})).startCheckIn.meeting.id as string
    case 'poker':
      return (await send(cookie, START_SPRINT_POKER, {teamId})).startSprintPoker.meetingId as string
    case 'retrospective':
      return await startRetro(owner)
    case 'teamPrompt':
      return (await send(cookie, START_TEAM_PROMPT, {teamId})).startTeamPrompt.meeting.id as string
    case 'teamHealth':
      return (
        await send(cookie, START_TEAM_HEALTH, {
          teamIds: [teamId],
          templateId: 'googleProjectAristotleTemplate'
        })
      ).startTeamHealth.meetings[0].id as string
  }
}

// Done tasks are archived and the agenda is cleared only once a check-in reaches First Call, so the
// facilitator is moved there to give the end path a team reset to perform
const startCheckInAtFirstCall = async (owner: Member) => {
  const {teamId, userId, cookie} = owner
  const data = await send(cookie, START_CHECK_IN, {teamId})
  const meetingId = data.startCheckIn.meeting.id as string
  await send(cookie, ADD_AGENDA_ITEM, {
    newAgendaItem: {
      content: 'Hiring plan',
      pinned: false,
      teamId,
      teamMemberId: TeamMemberId.join(teamId, userId),
      meetingId
    }
  })
  const createdTask = await send(cookie, CREATE_TASK, {
    newTask: {status: 'done', teamId, userId, content: paragraph('Shipped the release')}
  })
  const taskId = createdTask.createTask.task.id as string
  const pg = getKysely()
  const {phases} = await pg
    .selectFrom('NewMeeting')
    .select('phases')
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  const checkInPhases = phases as {
    phaseType: string
    stages: {id: string; isComplete: boolean}[]
  }[]
  checkInPhases
    .filter(({phaseType}) => phaseType === 'checkin' || phaseType === 'updates')
    .forEach(({stages}) => {
      stages.forEach((stage) => {
        stage.isComplete = true
      })
    })
  const firstCallStage = checkInPhases.find(({phaseType}) => phaseType === 'firstcall')!.stages[0]!
  await pg
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify(checkInPhases), facilitatorStageId: firstCallStage.id})
    .where('id', '=', meetingId)
    .execute()
  return {meetingId, taskId}
}

const readTeamAfterEnd = async (teamId: string, taskId: string) => {
  const task = await selectTasks().where('id', '=', taskId).executeTakeFirstOrThrow()
  const agendaItems = await getKysely()
    .selectFrom('AgendaItem')
    .select('isActive')
    .where('teamId', '=', teamId)
    .execute()
  return {taskTags: task.tags, agendaItemActiveStates: agendaItems.map(({isActive}) => isActive)}
}

let sweepOwner: Member
let resolveInfo: GraphQLResolveInfo

beforeAll(async () => {
  sweepOwner = await signUp()
  resolveInfo = await getResolveInfo()
}, 60000)

afterAll(() => {
  const pubSub = getPubSub()
  ;[pubSub.publisher, pubSub.subscriber, getRedis()].forEach((redis) => redis.stream.unref())
})

// each run takes one capped bite, so a test that wants the whole backlog keeps running the phase
// until a run touches nothing
const drain = async <T extends {id: string}>(sweep: () => Promise<T[]>) => {
  const sweptIds: string[] = []
  for (let run = 0; run < 40; run++) {
    const swept = await sweep()
    if (swept.length === 0) return sweptIds
    sweptIds.push(...swept.map(({id}) => id))
  }
  throw new Error('the sweep never drained')
}

const markedIds = () => drain(markIdleMeetings)

const endedIds = () => drain(() => endMarkedMeetings(resolveInfo))

test('the first sweep over a backlog marks everything and ends nothing', async () => {
  const backlogIds = await Promise.all(
    [61, 200, 400].map((days) =>
      seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(days)})
    )
  )
  expect(await markedIds()).toEqual(expect.arrayContaining(backlogIds))
  const ended = await endedIds()
  backlogIds.forEach((meetingId) => expect(ended).not.toContain(meetingId))
})

test('one run marks at most a batch and leaves the rest to the next run', async () => {
  // the cap is what staggers the backlog's deadlines, so they never all come due in one later run
  await markedIds()
  const backlogIds = await Promise.all(
    Array.from({length: SWEEP_BATCH_SIZE + 3}, () =>
      seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
    )
  )
  const firstRun = await markIdleMeetings()
  expect(firstRun).toHaveLength(SWEEP_BATCH_SIZE)
  const everyRun = [...firstRun.map(({id}) => id), ...(await markedIds())]
  expect(everyRun).toEqual(expect.arrayContaining(backlogIds))
})

test('marks at 60 idle days, not at 59', async () => {
  const freshMeetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(59)})
  expect(await markedIds()).not.toContain(freshMeetingId)
  const idleMeetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(60)})
  expect(await markedIds()).toContain(idleMeetingId)
})

test('marking is idempotent and does not move a promised deadline', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
  await markIdleMeetings()
  const promisedAutoEndsAt = await getAutoEndsAt(meetingId)
  expect(promisedAutoEndsAt).not.toBeNull()
  expect(await markedIds()).not.toContain(meetingId)
  expect(await getAutoEndsAt(meetingId)).toEqual(promisedAutoEndsAt)
})

test('a deadline already promised survives a change to the grace period', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
  await markIdleMeetings()
  const promisedAutoEndsAt = await getAutoEndsAt(meetingId)
  await withGraceDays(45, async () => {
    await markIdleMeetings()
    expect(await getAutoEndsAt(meetingId)).toEqual(promisedAutoEndsAt)
  })
})

test('the grace period is the one in force when the deadline is promised', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
  await withGraceDays(45, () => markIdleMeetings())
  const {days} = await getKysely()
    .selectFrom('NewMeeting')
    .select(sql<string>`round(extract(epoch from "autoEndsAt" - now()) / 86400)`.as('days'))
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  expect(Number(days)).toBe(45)
})

test('a meeting scheduled to end later is never marked', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {
    lastActivityAt: daysAgo(70),
    scheduledEndTime: daysFromNow(1)
  })
  expect(await markedIds()).not.toContain(meetingId)
})

test('an ended meeting is never marked', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {
    lastActivityAt: daysAgo(400),
    endedAt: daysAgo(300)
  })
  expect(await markedIds()).not.toContain(meetingId)
})

test('a meeting rescued before the sweep runs is not marked', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
  await touchMeetingActivity(meetingId)
  expect(await markedIds()).not.toContain(meetingId)
})

test('a meeting rescued while the mark waits on its row is not marked', async () => {
  // the mark race: the rescue leaves autoEndsAt null, so only re-checking lastActivityAt catches it
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
  const pg = getKysely()
  let sweep = Promise.resolve<string[]>([])
  await pg.transaction().execute(async (trx) => {
    await trx
      .selectFrom('NewMeeting')
      .select('id')
      .where('id', '=', meetingId)
      .forUpdate()
      .execute()
    sweep = markedIds()
    await waitForBlockedWrite('set "autoEndsAt"')
    await trx
      .updateTable('NewMeeting')
      .set({lastActivityAt: sql<Date>`CURRENT_TIMESTAMP`, autoEndsAt: null})
      .where('id', '=', meetingId)
      .execute()
  })
  expect(await sweep).not.toContain(meetingId)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
}, 30000)

test('a rescued meeting gets a fresh grace period when it is marked again', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {
    lastActivityAt: daysAgo(70),
    autoEndsAt: daysAgo(25)
  })
  await touchMeetingActivity(meetingId)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(61)})
  expect(await markedIds()).toContain(meetingId)
  const {days} = await getKysely()
    .selectFrom('NewMeeting')
    .select(sql<string>`round(extract(epoch from "autoEndsAt" - now()) / 86400)`.as('days'))
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()
  expect(Number(days)).toBe(30)
})

const notifiedMeetingIds = () =>
  (IntegrationNotifier.endMeeting as jest.Mock).mock.calls.map(([, meetingId]) => meetingId)

const waitForNotifier = async (meetingId: string) => {
  for (let attempt = 0; attempt < 250; attempt++) {
    if (notifiedMeetingIds().includes(meetingId)) return true
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  return false
}

const endByHand = async (meetingId: string) => {
  const meeting = await selectNewMeetings().where('id', '=', meetingId).executeTakeFirstOrThrow()
  const dataLoader = getNewDataLoader('sweepIdleMeetings.test')
  try {
    const authToken = new AuthToken({
      sub: meeting.facilitatorUserId!,
      tms: [meeting.teamId],
      rol: 'impersonate'
    })
    const endArgs = {
      context: {authToken, dataLoader, ip: '127.0.0.1'},
      info: resolveInfo,
      isSeriesEnd: false
    }
    if (meeting.meetingType === 'retrospective') await safeEndRetrospective({...endArgs, meeting})
    else if (meeting.meetingType === 'teamPrompt') await safeEndTeamPrompt({...endArgs, meeting})
    else throw new Error(`endByHand does not cover a ${meeting.meetingType}`)
  } finally {
    dataLoader.dispose()
  }
}

const setTeamMembership = async (teamId: string, isNotRemoved: boolean) =>
  getKysely().updateTable('TeamMember').set({isNotRemoved}).where('teamId', '=', teamId).execute()

const abandonMeeting = async (owner: Member) => {
  // a meeting on a team nobody is left on, which is how an abandoned onboarding team ends up: the
  // facilitator row was never filled in, and the last member's departure leaves nobody to hand it to
  const meetingId = await startRetro(owner)
  await getKysely()
    .updateTable('NewMeeting')
    .set({facilitatorUserId: null})
    .where('id', '=', meetingId)
    .execute()
  return meetingId
}

test('never marks a meeting on a team nobody is left on', async () => {
  const owner = await signUp()
  const meetingId = await seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(400)})
  await setTeamMembership(owner.teamId, false)
  expect(await markedIds()).not.toContain(meetingId)
})

test('gives up the deadline when the last member leaves during the grace period', async () => {
  const owner = await signUp()
  const meetingId = await abandonMeeting(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400)})
  expect(await markedIds()).toContain(meetingId)
  await setTeamMembership(owner.teamId, false)
  await setIdleClock(meetingId, {autoEndsAt: daysAgo(1)})
  const meetingTags = {tags: expect.objectContaining({meetingId})}
  const loggedNotices = jest.spyOn(Logger, 'info').mockImplementation(() => {})
  const loggedFailures = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  try {
    expect(await endedIds()).not.toContain(meetingId)
    expect(loggedNotices).toHaveBeenCalledWith(expect.any(String), meetingTags)
    expect(loggedFailures).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining(meetingTags)
    )
  } finally {
    loggedNotices.mockRestore()
    loggedFailures.mockRestore()
  }
  const {endedAt, autoEndsAt} = await getMeetingClock(meetingId)
  expect(endedAt).toBeNull()
  expect(autoEndsAt).toBeNull()
  // and it stays out of the machine instead of being marked again every grace period
  expect(await markedIds()).not.toContain(meetingId)
}, 60000)

test('marks the meeting again, with a fresh deadline, once somebody rejoins', async () => {
  const owner = await signUp()
  const meetingId = await abandonMeeting(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400)})
  expect(await markedIds()).toContain(meetingId)
  await setTeamMembership(owner.teamId, false)
  await setIdleClock(meetingId, {autoEndsAt: daysAgo(1)})
  const loggedNotices = jest.spyOn(Logger, 'info').mockImplementation(() => {})
  try {
    await endMarkedMeetings(resolveInfo)
  } finally {
    loggedNotices.mockRestore()
  }
  expect((await getMeetingClock(meetingId)).autoEndsAt).toBeNull()
  await setTeamMembership(owner.teamId, true)
  expect(await markedIds()).toContain(meetingId)
  const {autoEndsAt} = await getMeetingClock(meetingId)
  expect(autoEndsAt!.getTime()).toBeGreaterThan(Date.now())
}, 60000)

test('never ends an unmarked meeting, however old', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(900)})
  // the mark phase would give it a deadline, so the end phase is asked on its own
  expect(await endedIds()).not.toContain(meetingId)
  expect(await getEndedAt(meetingId)).toBeNull()
})

test('leaves a meeting whose deadline is tomorrow', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {
    lastActivityAt: daysAgo(400),
    autoEndsAt: daysFromNow(1)
  })
  expect(await endedIds()).not.toContain(meetingId)
  expect(await getEndedAt(meetingId)).toBeNull()
})

test('ends a meeting whose deadline has passed, whatever its idle age', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  const [endedMeeting] = (await endMarkedMeetings(resolveInfo)).filter(({id}) => id === meetingId)
  const {endedAt, summaryPageId} = await getMeetingClock(meetingId)
  expect(endedAt).not.toBeNull()
  expect(summaryPageId).not.toBeNull()
  expect(endedMeeting).toEqual({
    id: meetingId,
    teamId: owner.teamId,
    meetingType: 'retrospective',
    name: expect.any(String),
    summaryPageId
  })
}, 60000)

test('ends a meeting cleanly when everyone has left the team', async () => {
  // an abandoned team is exactly this sweep's population, and a throw after the claim would leave
  // the meeting ended with no summary page
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: false, isLead: false})
    .where('teamId', '=', owner.teamId)
    .execute()
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  expect(await endedIds()).toContain(meetingId)
  const {endedAt, summaryPageId} = await getMeetingClock(meetingId)
  expect(endedAt).not.toBeNull()
  expect(summaryPageId).not.toBeNull()
}, 60000)

test('running the sweep twice ends each meeting once', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  expect(await endedIds()).toContain(meetingId)
  expect(await endedIds()).not.toContain(meetingId)
}, 60000)

test('marks and ends a meeting whose facilitator has left the team', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await getKysely()
    .updateTable('NewMeeting')
    .set({facilitatorUserId: null})
    .where('id', '=', meetingId)
    .execute()
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(95)})
  expect(await markedIds()).toContain(meetingId)
  await setIdleClock(meetingId, {autoEndsAt: daysAgo(1)})
  expect(await endedIds()).toContain(meetingId)
  const {endedAt, summaryPageId} = await getMeetingClock(meetingId)
  expect(endedAt).not.toBeNull()
  expect(summaryPageId).not.toBeNull()
}, 60000)

test('a meeting rescued while the end claim waits on its row is not ended', async () => {
  // the end race, and it is irreversible: claiming must re-check autoEndsAt, not just endedAt
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  const pg = getKysely()
  const quietSkips = jest.spyOn(Logger, 'info').mockImplementation(() => {})
  let sweep = Promise.resolve<string[]>([])
  try {
    await pg.transaction().execute(async (trx) => {
      await trx
        .selectFrom('NewMeeting')
        .select('id')
        .where('id', '=', meetingId)
        .forUpdate()
        .execute()
      sweep = endedIds()
      await waitForBlockedWrite('set "endedAt"')
      await trx
        .updateTable('NewMeeting')
        .set({lastActivityAt: sql<Date>`CURRENT_TIMESTAMP`, autoEndsAt: null})
        .where('id', '=', meetingId)
        .execute()
    })
    expect(await sweep).not.toContain(meetingId)
    expect(await getEndedAt(meetingId)).toBeNull()
    expect(quietSkips).toHaveBeenCalledWith(
      expect.objectContaining({message: 'Meeting is no longer due to auto end'}),
      {tags: {meetingId, meetingType: 'retrospective'}}
    )
  } finally {
    quietSkips.mockRestore()
  }
}, 60000)

test('a meeting ended by hand while the end claim waits on its row is left to that end', async () => {
  // the claim reports both of its refusals as CONFLICT, so the row cannot say which happened: an
  // ended row looks the same whether a person ended it or the end path threw after claiming. Report
  // this one as auto ended and the team is told a meeting they ended on purpose was swept away, on
  // top of a second summary page racing the one their own end is publishing
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  const pg = getKysely()
  const quietSkips = jest.spyOn(Logger, 'info').mockImplementation(() => {})
  let sweep = Promise.resolve<string[]>([])
  try {
    await pg.transaction().execute(async (trx) => {
      await trx
        .selectFrom('NewMeeting')
        .select('id')
        .where('id', '=', meetingId)
        .forUpdate()
        .execute()
      sweep = endedIds()
      await waitForBlockedWrite('set "endedAt"')
      await trx
        .updateTable('NewMeeting')
        .set({endedAt: sql<Date>`CURRENT_TIMESTAMP`})
        .where('id', '=', meetingId)
        .execute()
    })
    expect(await sweep).not.toContain(meetingId)
    expect(quietSkips).toHaveBeenCalledWith(
      expect.objectContaining({message: 'Meeting is no longer due to auto end'}),
      {tags: {meetingId, meetingType: 'retrospective'}}
    )
  } finally {
    quietSkips.mockRestore()
  }
  // the page belongs to the end that claimed the meeting, which is still publishing it
  expect((await getMeetingClock(meetingId)).summaryPageId).toBeNull()
}, 60000)

test('the auto-end claim refuses a meeting whose deadline was cleared', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(400)})
  await expect(claimMeetingEnd(meetingId, true)).rejects.toThrow(
    'Meeting is no longer due to auto end'
  )
  expect(await getEndedAt(meetingId)).toBeNull()
  await setIdleClock(meetingId, {autoEndsAt: daysAgo(1)})
  await claimMeetingEnd(meetingId, true)
  expect(await getEndedAt(meetingId)).not.toBeNull()
})

test('a meeting the sweep gives up on does not stop the others', async () => {
  const owner = await signUp()
  const abandonedMeetingId = await abandonMeeting(owner)
  await setTeamMembership(owner.teamId, false)
  await setIdleClock(abandonedMeetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  const otherOwner = await signUp()
  const meetingId = await abandonMeeting(otherOwner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  const loggedNotices = jest.spyOn(Logger, 'info').mockImplementation(() => {})
  try {
    const ended = await endedIds()
    expect(ended).not.toContain(abandonedMeetingId)
    expect(ended).toContain(meetingId)
  } finally {
    loggedNotices.mockRestore()
  }
  const {endedAt, autoEndsAt} = await getMeetingClock(abandonedMeetingId)
  expect(endedAt).toBeNull()
  expect(autoEndsAt).toBeNull()
}, 60000)

test('a meeting that fails after it is claimed still gets a summary page and is reported', async () => {
  // the row can never be selected again, so nothing else would ever finish it, and leaving it out
  // of the result would mean nobody is ever told the meeting ended
  const owner = await signUp()
  const unreadableMeetingId = await seedBareMeeting(owner.teamId, {
    lastActivityAt: daysAgo(400),
    autoEndsAt: daysAgo(1)
  })
  await getKysely()
    .updateTable('NewMeeting')
    .set({meetingType: 'action'})
    .where('id', '=', unreadableMeetingId)
    .execute()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  const loggedFailures = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  try {
    const ended = await endedIds()
    expect(ended).toContain(unreadableMeetingId)
    expect(ended).toContain(meetingId)
    expect(loggedFailures).toHaveBeenCalled()
  } finally {
    loggedFailures.mockRestore()
  }
  const {endedAt, summaryPageId} = await getMeetingClock(unreadableMeetingId)
  expect(endedAt).not.toBeNull()
  expect(summaryPageId).not.toBeNull()
}, 60000)

test('a swept check-in leaves the team and its summary email alone', async () => {
  const owner = await signUp()
  const {meetingId, taskId} = await startCheckInAtFirstCall(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  expect(await endedIds()).toContain(meetingId)
  const {taskTags, agendaItemActiveStates} = await readTeamAfterEnd(owner.teamId, taskId)
  expect(taskTags).not.toContain('archived')
  expect(agendaItemActiveStates).toEqual([true])
  expect(sendSummaryEmail).not.toHaveBeenCalledWith(
    meetingId,
    expect.anything(),
    expect.anything(),
    expect.anything()
  )
  expect(IntegrationNotifier.endMeeting).not.toHaveBeenCalledWith(
    expect.anything(),
    meetingId,
    owner.teamId
  )
}, 60000)

test('a check-in ended by hand still resets the team and mails the summary', async () => {
  const owner = await signUp()
  const {meetingId, taskId} = await startCheckInAtFirstCall(owner)
  const meeting = await selectNewMeetings().where('id', '=', meetingId).executeTakeFirstOrThrow()
  if (meeting.meetingType !== 'action') throw new Error('expected a check-in')
  const authToken = new AuthToken({
    sub: meeting.facilitatorUserId!,
    tms: [owner.teamId],
    rol: 'impersonate'
  })
  const dataLoader = getNewDataLoader('sweepIdleMeetings.test')
  try {
    const context = {authToken, dataLoader, ip: '127.0.0.1'}
    await safeEndCheckIn({meeting, context, info: resolveInfo, isSeriesEnd: false})
  } finally {
    dataLoader.dispose()
  }
  const {taskTags, agendaItemActiveStates} = await readTeamAfterEnd(owner.teamId, taskId)
  expect(taskTags).toContain('archived')
  expect(agendaItemActiveStates).toEqual([false])
  expect(sendSummaryEmail).toHaveBeenCalledWith(
    meetingId,
    expect.any(Number),
    expect.anything(),
    resolveInfo
  )
  expect(IntegrationNotifier.endMeeting).toHaveBeenCalledWith(
    expect.anything(),
    meetingId,
    owner.teamId
  )
}, 60000)

test.each(['action', 'poker', 'retrospective', 'teamHealth', 'teamPrompt'] as const)(
  'the sweep ends a %s, with no summary email and no notification to the team',
  async (meetingType) => {
    const owner = await signUp()
    const meetingId = await startMeeting(owner, meetingType)
    await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
    expect(await endedIds()).toContain(meetingId)
    const {endedAt, summaryPageId, summarySentAt} = await getMeetingClock(meetingId)
    expect(endedAt).not.toBeNull()
    expect(summaryPageId).not.toBeNull()
    expect(summarySentAt).toBeNull()
    expect(sendSummaryEmail).not.toHaveBeenCalled()
    // scoped to this meeting: another type's detached tail can land during this case
    expect(notifiedMeetingIds()).not.toContain(meetingId)
  },
  60000
)

test.each(['retrospective', 'teamPrompt'] as const)(
  'a swept %s tells the team nothing, while an end by hand still does',
  async (meetingType) => {
    const sweptOwner = await signUp()
    const sweptMeetingId = await startMeeting(sweptOwner, meetingType)
    await setIdleClock(sweptMeetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
    expect(await endedIds()).toContain(sweptMeetingId)
    // in these two types the notification is detached behind the summary, so an assertion made now
    // would pass before an ungated call could arrive. The meeting ended by hand is the control: it
    // starts later and still arrives, which is what makes the swept meeting's silence evidence
    const handOwner = await signUp()
    const handMeetingId = await startMeeting(handOwner, meetingType)
    await endByHand(handMeetingId)
    expect(await waitForNotifier(handMeetingId)).toBe(true)
    expect(notifiedMeetingIds()).not.toContain(sweptMeetingId)
  },
  60000
)

test('processRecurrence marks and ends on the same schedule it already runs on', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
  let res = await sendIntranet({query: PROCESS_RECURRENCE})
  while (res.errors?.[0]?.message === 'Mutation processRecurrence is already running') {
    await new Promise((resolve) => setTimeout(resolve, 100))
    res = await sendIntranet({query: PROCESS_RECURRENCE})
  }
  expect(res.errors).toBeUndefined()
  expect(res.data.processRecurrence.idleMeetingsMarked).toBeGreaterThanOrEqual(1)
  expect(res.data.processRecurrence.idleMeetingsEnded).toBeGreaterThanOrEqual(0)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
}, 60000)
