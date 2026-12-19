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

// Keep summary page creation real. Stub the background AI jobs so they can't
// query Postgres after Jest closes the pool.
jest.mock('../graphql/mutations/helpers/generateRetroSummary', () => ({
  generateRetroSummary: jest.fn().mockResolvedValue(null)
}))

jest.mock('../graphql/mutations/helpers/updateQualAIMeetingsCount', () =>
  jest.fn().mockResolvedValue(undefined)
)

jest.mock('../graphql/mutations/helpers/updateTeamGroupingBriefing', () =>
  jest.fn().mockResolvedValue(undefined)
)

jest.mock('../graphql/mutations/helpers/notifications/IntegrationNotifier', () => ({
  IntegrationNotifier: {endMeeting: jest.fn().mockResolvedValue(undefined)}
}))

jest.mock('../graphql/mutations/helpers/getIdleMeetingRecipients', () => {
  const actual = jest.requireActual('../graphql/mutations/helpers/getIdleMeetingRecipients')
  return {__esModule: true, default: jest.fn(actual.default)}
})

jest.mock('../notifications/insertAndPublishNotifications', () => {
  const actual = jest.requireActual('../notifications/insertAndPublishNotifications')
  return {__esModule: true, default: jest.fn(actual.default)}
})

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
import getIdleMeetingRecipients from '../graphql/mutations/helpers/getIdleMeetingRecipients'
import {IntegrationNotifier} from '../graphql/mutations/helpers/notifications/IntegrationNotifier'
import safeEndCheckIn from '../graphql/mutations/helpers/safeEndCheckIn'
import safeEndRetrospective from '../graphql/mutations/helpers/safeEndRetrospective'
import safeEndTeamPrompt from '../graphql/mutations/helpers/safeEndTeamPrompt'
import {
  endMarkedMeetings,
  markIdleMeetings,
  SWEEP_BATCH_SIZE
} from '../graphql/mutations/helpers/sweepIdleMeetings'
import touchMeetingActivityWithLoader from '../graphql/mutations/helpers/touchMeetingActivity'
import getNotificationEvent from '../notifications/getNotificationEvent'
import insertAndPublishNotifications from '../notifications/insertAndPublishNotifications'
import notificationEventWays from '../notifications/notificationEventWays'
import getKysely from '../postgres/getKysely'
import {selectNewMeetings, selectTasks} from '../postgres/select'
import getPubSub from '../utils/getPubSub'
import getRedis from '../utils/getRedis'
import {Logger} from '../utils/Logger'
import {sendIntranet, sendPublic, signUp, toAuthCookie} from './common'

let idleDaysToMark = 60
let autoEndGraceDays = 30

type Member = Awaited<ReturnType<typeof signUp>>
type MeetingTypeEnum = 'action' | 'poker' | 'retrospective' | 'teamHealth' | 'teamPrompt'

const touchMeetingActivity = async (meetingId: string) => {
  const dataLoader = getNewDataLoader('sweepIdleMeetingsTest')
  try {
    return await touchMeetingActivityWithLoader(dataLoader, meetingId)
  } finally {
    dataLoader.dispose()
  }
}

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

const makeMeetingsDue = (meetingIds: string[], lastActivityAt: RawBuilder<Date> = daysAgo(400)) =>
  Promise.all(
    meetingIds.map((meetingId) => setIdleClock(meetingId, {lastActivityAt, autoEndsAt: daysAgo(1)}))
  )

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
  const {addAgendaItem} = await send(cookie, ADD_AGENDA_ITEM, {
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
  return {meetingId, taskId, agendaItemId: addAgendaItem.agendaItem.id as string}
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

afterAll(async () => {
  const pubSub = getPubSub()
  pubSub.destroy()
  await Promise.all([pubSub.publisher.quit(), pubSub.subscriber.quit(), getRedis().quit()])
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

const autoEndedNotifications = (teamId: string) =>
  getKysely()
    .selectFrom('Notification')
    .select(['id', 'userId', 'teamId', 'meetingId', 'meetingCount', 'status'])
    .where('type', '=', 'MEETING_AUTO_ENDED')
    .where('teamId', '=', teamId)
    .orderBy('createdAt')
    .execute()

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

test('a run leaves at most one of two teams straddling the batch boundary', async () => {
  // draining first gives the batch to the teams seeded below, whatever order they were created in
  await markedIds()
  const otherOwner = await signUp()
  const backlogTeamIds = [sweepOwner.teamId, otherOwner.teamId]
  const backlogIdsByTeamId = new Map(backlogTeamIds.map((teamId) => [teamId, [] as string[]]))
  // interleaved, so the insertion order a plain scan would follow splits both teams
  for (let seededCount = 0; seededCount < SWEEP_BATCH_SIZE + 5; seededCount++) {
    const teamId = backlogTeamIds[seededCount % backlogTeamIds.length]!
    const meetingId = await seedBareMeeting(teamId, {lastActivityAt: daysAgo(70)})
    backlogIdsByTeamId.get(teamId)!.push(meetingId)
  }
  const firstRun = await markIdleMeetings()
  expect(firstRun).toHaveLength(SWEEP_BATCH_SIZE)
  const firstRunIds = new Set(firstRun.map(({id}) => id))
  const wholeTeamIds = backlogTeamIds.filter((teamId) =>
    backlogIdsByTeamId.get(teamId)!.every((meetingId) => firstRunIds.has(meetingId))
  )
  expect(wholeTeamIds.length).toBeGreaterThanOrEqual(1)
}, 60000)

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
  expect(await autoEndedNotifications(owner.teamId)).toEqual([])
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
  expect(await autoEndedNotifications(sweepOwner.teamId)).toEqual([])
})

test('ends a meeting whose deadline has passed, whatever its idle age', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  const [endedMeeting] = (await endMarkedMeetings(resolveInfo)).filter(({id}) => id === meetingId)
  const {endedAt, summaryPageId, autoEndsAt} = await getMeetingClock(meetingId)
  expect(endedAt).not.toBeNull()
  expect(summaryPageId).not.toBeNull()
  expect(autoEndsAt).not.toBeNull()
  expect(endedAt!.getTime()).toBeGreaterThanOrEqual(autoEndsAt!.getTime())
  expect(endedMeeting).toEqual({
    id: meetingId,
    teamId: owner.teamId,
    meetingType: 'retrospective',
    name: expect.any(String),
    lastActivityAt: expect.any(Date),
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
    expect(await autoEndedNotifications(owner.teamId)).toEqual([])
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
  expect(await autoEndedNotifications(owner.teamId)).toEqual([])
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

test('a future scheduled end takes precedence over a previously promised idle deadline', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {
    lastActivityAt: daysAgo(100),
    autoEndsAt: daysAgo(1),
    scheduledEndTime: daysFromNow(10)
  })
  await expect(claimMeetingEnd(meetingId, true)).rejects.toThrow('Meeting is no longer due')
  expect(await endedIds()).not.toContain(meetingId)
  expect(await getEndedAt(meetingId)).toBeNull()
}, 60000)

test.each([
  ['editing', 'updateAgendaItem(updatedAgendaItem: {id: $id, content: "New topic"})'],
  ['removing', 'removeAgendaItem(agendaItemId: $id)']
])('%s an agenda item rescues the check-in', async (_action, mutation) => {
  const owner = await signUp()
  const {meetingId, agendaItemId} = await startCheckInAtFirstCall(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70), autoEndsAt: daysFromNow(20)})
  await send(owner.cookie, `mutation ChangeAgenda($id: ID!) { ${mutation} { meetingId } }`, {
    id: agendaItemId
  })
  expect(await getAutoEndsAt(meetingId)).toBeNull()
})

test('a meeting a person ends after its date has passed no longer carries the date', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  await endByHand(meetingId)
  const {endedAt, autoEndsAt} = await getMeetingClock(meetingId)
  expect(endedAt).not.toBeNull()
  expect(autoEndsAt).toBeNull()
}, 60000)

test('a person whose end claim loses to the sweep leaves the date the sweep kept', async () => {
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {
    lastActivityAt: daysAgo(400),
    autoEndsAt: daysAgo(1)
  })
  const {autoEndsAt: promisedDate} = await getMeetingClock(meetingId)
  const pg = getKysely()
  let personClaim = Promise.resolve<unknown>(null)
  await pg.transaction().execute(async (trx) => {
    await trx
      .selectFrom('NewMeeting')
      .select('id')
      .where('id', '=', meetingId)
      .forUpdate()
      .execute()
    personClaim = claimMeetingEnd(meetingId).catch((error: unknown) => error)
    await waitForBlockedWrite('set "endedAt"')
    await trx
      .updateTable('NewMeeting')
      .set({endedAt: sql<Date>`CURRENT_TIMESTAMP`})
      .where('id', '=', meetingId)
      .execute()
  })
  expect(await personClaim).toEqual(expect.objectContaining({message: 'Meeting already ended'}))
  const {endedAt, autoEndsAt} = await getMeetingClock(meetingId)
  expect(endedAt).not.toBeNull()
  expect(autoEndsAt).toEqual(promisedDate)
}, 60000)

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
  expect(await autoEndedNotifications(owner.teamId)).toEqual([
    expect.objectContaining({userId: owner.userId, meetingCount: 2})
  ])
}, 60000)

test('meetings swept together share the team’s first summary index', async () => {
  const owner = await signUp()
  const meetingIds = await Promise.all([
    startMeeting(owner, 'action'),
    startMeeting(owner, 'retrospective'),
    startMeeting(owner, 'teamPrompt')
  ])
  await makeMeetingsDue(meetingIds)
  expect(await endedIds()).toEqual(expect.arrayContaining(meetingIds))
  const summaryPages = await getKysely()
    .selectFrom('Page')
    .innerJoin('Team', 'Team.meetingTOCpageId', 'Page.parentPageId')
    .select('Page.summaryMeetingId')
    .where('Team.id', '=', owner.teamId)
    .execute()
  expect(summaryPages.map(({summaryMeetingId}) => summaryMeetingId)).toEqual(
    expect.arrayContaining(meetingIds)
  )
}, 60000)

test('a swept check-in leaves the team and its summary email alone', async () => {
  const owner = await signUp()
  const {meetingId, taskId} = await startCheckInAtFirstCall(owner)
  const {createTask} = await send(owner.cookie, CREATE_TASK, {
    newTask: {
      status: 'active',
      teamId: owner.teamId,
      userId: owner.userId,
      meetingId,
      sortOrder: 42,
      content: paragraph('Follow up')
    }
  })
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(400), autoEndsAt: daysAgo(1)})
  expect(await endedIds()).toContain(meetingId)
  const {taskTags, agendaItemActiveStates} = await readTeamAfterEnd(owner.teamId, taskId)
  const meetingTask = await selectTasks()
    .where('id', '=', createTask.task.id)
    .executeTakeFirstOrThrow()
  expect(meetingTask.sortOrder).toBe(42)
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

test('processRecurrence marks an idle meeting and ends a different meeting that is due', async () => {
  const dueMeetingId = await startRetro(await signUp())
  await makeMeetingsDue([dueMeetingId])
  const meetingId = await seedBareMeeting(sweepOwner.teamId, {lastActivityAt: daysAgo(70)})
  let res = await sendIntranet({query: PROCESS_RECURRENCE})
  while (res.errors?.[0]?.message === 'Mutation processRecurrence is already running') {
    await new Promise((resolve) => setTimeout(resolve, 100))
    res = await sendIntranet({query: PROCESS_RECURRENCE})
  }
  expect(res.errors).toBeUndefined()
  expect(res.data.processRecurrence.idleMeetingsMarked).toBeGreaterThanOrEqual(1)
  expect(res.data.processRecurrence.idleMeetingsEnded).toBeGreaterThanOrEqual(1)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
  expect(await getEndedAt(meetingId)).toBeNull()
  expect(await getEndedAt(dueMeetingId)).not.toBeNull()
}, 60000)

const JOIN_MEETING = `
  mutation JoinMeeting($meetingId: ID!) {
    joinMeeting(meetingId: $meetingId) {
      meetingId
    }
  }
`

const CREATE_REFLECTION = `
  mutation CreateReflection($input: CreateReflectionInput!) {
    createReflection(input: $input) {
      reflectionId
    }
  }
`

const SEND_BATCH_NOTIFICATION_EMAILS = `
  mutation SendBatchNotificationEmails {
    sendBatchNotificationEmails
  }
`

const ENDING_SOON_NOTIFICATION = `
  query EndingSoonNotification($id: ID!) {
    viewer {
      notification(id: $id) {
        __typename
        id
        type
        status
        ... on NotifyMeetingEndingSoon {
          meetingCount
          meeting {
            id
            autoEndsAt
            endedAt
          }
        }
      }
    }
  }
`

const endingSoonNotifications = (teamId: string) =>
  getKysely()
    .selectFrom('Notification')
    .select(['id', 'userId', 'teamId', 'meetingId', 'meetingCount', 'status'])
    .where('type', '=', 'MEETING_ENDING_SOON')
    .where('teamId', '=', teamId)
    .orderBy('createdAt')
    .execute()

const notifiedUserIds = async (teamId: string) =>
  (await endingSoonNotifications(teamId)).map(({userId}) => userId).sort()

const addTeammate = async (owner: Member): Promise<Member> => {
  const teammate = await signUp()
  await getKysely()
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(owner.teamId, teammate.userId),
      teamId: owner.teamId,
      userId: teammate.userId,
      isLead: false
    })
    .execute()
  const authToken = new AuthToken({sub: teammate.userId, tms: [teammate.teamId, owner.teamId]})
  return {...teammate, cookie: toAuthCookie(authToken)}
}

const getFirstPromptId = async (meetingId: string) => {
  const {id} = await getKysely()
    .selectFrom('TemplatePrompt')
    .innerJoin('NewMeeting', 'NewMeeting.templateId', 'TemplatePrompt.templateId')
    .select('TemplatePrompt.id')
    .where('NewMeeting.id', '=', meetingId)
    .where('TemplatePrompt.removedAt', 'is', null)
    .orderBy('TemplatePrompt.sortOrder')
    .executeTakeFirstOrThrow()
  return id
}

const joinAndReflect = async (teammate: Member, meetingId: string, promptId: string) => {
  await send(teammate.cookie, JOIN_MEETING, {meetingId})
  await send(teammate.cookie, CREATE_REFLECTION, {
    input: {content: paragraph('Deploys are slow'), meetingId, promptId, sortOrder: 0}
  })
}

const setFacilitator = (meetingIds: string[], userId: string) =>
  getKysely()
    .updateTable('NewMeeting')
    .set({facilitatorUserId: userId})
    .where('id', 'in', meetingIds)
    .execute()

const insertTeammate = async (teamId: string) => {
  const userId = `local|${generateUID()}`
  const pg = getKysely()
  await pg
    .insertInto('User')
    .values({
      id: userId,
      email: `${generateUID()}@example.com`,
      picture: 'https://example.com/pic.png',
      preferredName: 'Teammate',
      identities: []
    })
    .execute()
  await pg
    .insertInto('TeamMember')
    .values({id: TeamMemberId.join(teamId, userId), teamId, userId, isLead: false})
    .execute()
  return userId
}

const insertTeamWithFacilitator = async () => {
  const teamId = generateUID()
  await getKysely()
    .insertInto('Team')
    .values({id: teamId, name: 'Idle team', orgId: sweepOwner.orgId})
    .execute()
  return {teamId, userId: await insertTeammate(teamId)}
}

const setPhases = (meetingId: string, phases: object[]) =>
  getKysely()
    .updateTable('NewMeeting')
    .set({phases: JSON.stringify(phases)})
    .where('id', '=', meetingId)
    .execute()

test('everything a person can put into a meeting makes them a recipient, and looking does not', async () => {
  const owner = await signUp()
  const pg = getKysely()
  const [
    reflector,
    groupVoter,
    responder,
    commenter,
    taskCreator,
    agendaWriter,
    pokerVoter,
    healthVoter,
    bystander
  ] = (await Promise.all(Array.from({length: 9}, () => insertTeammate(owner.teamId)))) as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string
  ]
  const retroId = await startRetro(owner)
  const retroPromptId = await getFirstPromptId(retroId)
  const groupId = generateUID()
  await pg
    .insertInto('RetroReflectionGroup')
    .values({id: groupId, meetingId: retroId, promptId: retroPromptId, voterIds: [groupVoter]})
    .execute()
  await pg
    .insertInto('RetroReflection')
    .values({
      id: generateUID(),
      meetingId: retroId,
      promptId: retroPromptId,
      reflectionGroupId: groupId,
      creatorId: reflector,
      content: paragraph('Deploys are slow'),
      plaintextContent: 'Deploys are slow'
    })
    .execute()
  await pg
    .insertInto('Task')
    .values({
      id: generateUID(),
      teamId: owner.teamId,
      meetingId: retroId,
      createdBy: taskCreator,
      userId: taskCreator,
      content: paragraph('Fix deploys'),
      plaintextContent: 'Fix deploys'
    })
    .execute()
  await pg
    .insertInto('AgendaItem')
    .values({
      id: generateUID(),
      teamId: owner.teamId,
      meetingId: retroId,
      teamMemberId: TeamMemberId.join(owner.teamId, agendaWriter),
      content: 'Hiring plan',
      sortOrder: 'a0'
    })
    .execute()
  const standupId = await startMeeting(owner, 'teamPrompt')
  await pg
    .insertInto('TeamPromptResponse')
    .values({
      meetingId: standupId,
      promptId: await getFirstPromptId(standupId),
      userId: responder,
      sortOrder: 0,
      content: paragraph('Shipped it'),
      plaintextContent: 'Shipped it'
    })
    .execute()
  const {id: discussionId} = await pg
    .selectFrom('Discussion')
    .select('id')
    .where('meetingId', '=', standupId)
    .executeTakeFirstOrThrow()
  await pg
    .insertInto('Comment')
    .values({
      id: generateUID(),
      discussionId,
      createdBy: commenter,
      threadSortOrder: 0,
      content: paragraph('Nice'),
      plaintextContent: 'Nice'
    })
    .execute()
  const pokerId = await seedBareMeeting(owner.teamId, {})
  await setPhases(pokerId, [{phaseType: 'ESTIMATE', stages: [{scores: [{userId: pokerVoter}]}]}])
  const healthId = await seedBareMeeting(owner.teamId, {})
  await setPhases(healthId, [
    {phaseType: 'TEAM_HEALTH', stages: [{votes: [{userId: healthVoter}]}]}
  ])
  const dataLoader = getNewDataLoader('sweepIdleMeetings.test')
  try {
    const recipients = await getIdleMeetingRecipients(
      [retroId, standupId, pokerId, healthId],
      dataLoader
    )
    expect(Object.fromEntries(recipients)).toEqual({
      [owner.userId]: expect.arrayContaining([retroId, standupId]),
      [reflector]: [retroId],
      [groupVoter]: [retroId],
      [taskCreator]: [retroId],
      [agendaWriter]: [retroId],
      [responder]: [standupId],
      [commenter]: [standupId],
      [pokerVoter]: [pokerId],
      [healthVoter]: [healthId]
    })
    expect(recipients.has(bystander)).toBe(false)
  } finally {
    dataLoader.dispose()
  }
}, 60000)

test('marking notifies the facilitator once, and a second sweep does not', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  expect(await markedIds()).toContain(meetingId)
  expect(await endingSoonNotifications(owner.teamId)).toEqual([
    {
      id: expect.any(String),
      userId: owner.userId,
      teamId: owner.teamId,
      meetingId,
      meetingCount: 1,
      status: 'UNREAD'
    }
  ])
  await markedIds()
  expect(await endingSoonNotifications(owner.teamId)).toHaveLength(1)
}, 60000)

test('a rescued meeting is notified again when it is marked again', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  expect(await endingSoonNotifications(owner.teamId)).toHaveLength(1)
  await touchMeetingActivity(meetingId)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(61)})
  expect(await markedIds()).toContain(meetingId)
  expect(await endingSoonNotifications(owner.teamId)).toHaveLength(2)
}, 60000)

test('notifies the facilitator and the teammates who contributed, not the whole team', async () => {
  const owner = await signUp()
  const [firstWriter, secondWriter, firstBystander, secondBystander] = (await Promise.all(
    Array.from({length: 4}, () => addTeammate(owner))
  )) as [Member, Member, Member, Member]
  const meetingId = await startRetro(owner)
  const promptId = await getFirstPromptId(meetingId)
  await joinAndReflect(firstWriter, meetingId, promptId)
  await joinAndReflect(secondWriter, meetingId, promptId)
  await send(firstBystander.cookie, JOIN_MEETING, {meetingId})
  await send(secondBystander.cookie, JOIN_MEETING, {meetingId})
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  expect(await notifiedUserIds(owner.teamId)).toEqual(
    [owner.userId, firstWriter.userId, secondWriter.userId].sort()
  )
}, 120000)

test('one notification per recipient per team, however many meetings were marked', async () => {
  const owner = await insertTeamWithFacilitator()
  await markedIds()
  const meetingIds = await Promise.all(
    Array.from({length: 9}, () => seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(70)}))
  )
  await setFacilitator(meetingIds, owner.userId)
  expect(await markIdleMeetings()).toEqual(
    expect.arrayContaining(meetingIds.map((id) => expect.objectContaining({id})))
  )
  const notifications = await endingSoonNotifications(owner.teamId)
  expect(notifications).toHaveLength(1)
  expect(notifications[0]).toMatchObject({userId: owner.userId, meetingCount: 9})
  expect(meetingIds).toContain(notifications[0]!.meetingId)
}, 60000)

test('each team is told about its own meetings', async () => {
  const firstOwner = await insertTeamWithFacilitator()
  const secondOwner = await insertTeamWithFacilitator()
  await markedIds()
  const firstMeetingIds = await Promise.all(
    [70, 80].map((days) => seedBareMeeting(firstOwner.teamId, {lastActivityAt: daysAgo(days)}))
  )
  const [secondMeetingId] = await Promise.all([
    seedBareMeeting(secondOwner.teamId, {lastActivityAt: daysAgo(70)})
  ])
  await setFacilitator(firstMeetingIds, firstOwner.userId)
  await setFacilitator([secondMeetingId!], secondOwner.userId)
  await markIdleMeetings()
  expect(await endingSoonNotifications(firstOwner.teamId)).toEqual([
    expect.objectContaining({userId: firstOwner.userId, meetingCount: 2})
  ])
  expect(await endingSoonNotifications(secondOwner.teamId)).toEqual([
    expect.objectContaining({
      userId: secondOwner.userId,
      meetingCount: 1,
      meetingId: secondMeetingId
    })
  ])
}, 60000)

test('the notification names the meeting that has been idle longest', async () => {
  const owner = await insertTeamWithFacilitator()
  await markedIds()
  const [newerMeetingId, oldestMeetingId, middleMeetingId] = await Promise.all(
    [65, 400, 120].map((days) => seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(days)}))
  )
  await setFacilitator([newerMeetingId!, oldestMeetingId!, middleMeetingId!], owner.userId)
  await markIdleMeetings()
  expect(await endingSoonNotifications(owner.teamId)).toEqual([
    expect.objectContaining({meetingId: oldestMeetingId, meetingCount: 3})
  ])
}, 60000)

test('a meeting rescued after it was marked but before the notice is written is left out', async () => {
  const owner = await insertTeamWithFacilitator()
  await markedIds()
  const meetingId = await seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(70)})
  const otherMeetingId = await seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(70)})
  await setFacilitator([meetingId, otherMeetingId], owner.userId)
  const {default: actualRecipients} = jest.requireActual(
    '../graphql/mutations/helpers/getIdleMeetingRecipients'
  )
  ;(getIdleMeetingRecipients as jest.Mock).mockImplementationOnce(async (...args) => {
    const recipients = await actualRecipients(...args)
    await touchMeetingActivity(meetingId)
    return recipients
  })
  const marked = await markIdleMeetings()
  const returnedIds = marked.map(({id}) => id)
  expect(returnedIds).toContain(otherMeetingId)
  expect(returnedIds).not.toContain(meetingId)
  expect(await endingSoonNotifications(owner.teamId)).toEqual([
    expect.objectContaining({meetingId: otherMeetingId, meetingCount: 1})
  ])
}, 60000)

test('a team whose every marked meeting was rescued is told nothing', async () => {
  const owner = await insertTeamWithFacilitator()
  await markedIds()
  const meetingId = await seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(70)})
  await setFacilitator([meetingId], owner.userId)
  const {default: actualRecipients} = jest.requireActual(
    '../graphql/mutations/helpers/getIdleMeetingRecipients'
  )
  ;(getIdleMeetingRecipients as jest.Mock).mockImplementationOnce(async (...args) => {
    const recipients = await actualRecipients(...args)
    await touchMeetingActivity(meetingId)
    return recipients
  })
  await markIdleMeetings()
  expect(await endingSoonNotifications(owner.teamId)).toEqual([])
}, 60000)

const failNoticesFor = (...teamIds: string[]) => {
  const {default: actualInsert} = jest.requireActual(
    '../notifications/insertAndPublishNotifications'
  )
  ;(insertAndPublishNotifications as jest.Mock).mockImplementation(
    async (notifications: {teamId: string}[], ...rest: unknown[]) => {
      if (notifications.some(({teamId}) => teamIds.includes(teamId))) {
        throw new Error('insert failed')
      }
      return actualInsert(notifications, ...rest)
    }
  )
  return () => (insertAndPublishNotifications as jest.Mock).mockImplementation(actualInsert)
}

test('a failed meeting lookup rolls back the deadline so the warning can be retried', async () => {
  const owner = await insertTeamWithFacilitator()
  await markedIds()
  const meetingId = await seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(70)})
  await setFacilitator([meetingId], owner.userId)
  const {default: getRecipients} = jest.requireActual<
    typeof import('../graphql/mutations/helpers/getIdleMeetingRecipients')
  >('../graphql/mutations/helpers/getIdleMeetingRecipients')
  jest.mocked(getIdleMeetingRecipients).mockImplementationOnce((meetingIds, dataLoader) => {
    dataLoader.get('newMeetings').prime(meetingId, new Error('meeting lookup failed'))
    return getRecipients(meetingIds, dataLoader)
  })
  const loggedFailures = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  try {
    await markIdleMeetings()
    expect(await getAutoEndsAt(meetingId)).toBeNull()
    expect(await endingSoonNotifications(owner.teamId)).toEqual([])
  } finally {
    loggedFailures.mockRestore()
  }
  expect(await markedIds()).toContain(meetingId)
  expect(await endingSoonNotifications(owner.teamId)).toHaveLength(1)
}, 60000)

test('a notice that cannot be written takes the mark back, and the next run recovers', async () => {
  const owner = await insertTeamWithFacilitator()
  await markedIds()
  const meetingId = await seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(70)})
  await setFacilitator([meetingId], owner.userId)
  const restoreInsert = failNoticesFor(owner.teamId)
  const loggedFailures = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  try {
    const marked = await markIdleMeetings()
    expect(marked.map(({id}) => id)).not.toContain(meetingId)
    expect(loggedFailures).toHaveBeenCalled()
  } finally {
    restoreInsert()
    loggedFailures.mockRestore()
  }
  expect(await getAutoEndsAt(meetingId)).toBeNull()
  expect(await endingSoonNotifications(owner.teamId)).toEqual([])
  expect(await markedIds()).toContain(meetingId)
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
  expect(await endingSoonNotifications(owner.teamId)).toEqual([
    expect.objectContaining({userId: owner.userId, meetingId, meetingCount: 1})
  ])
}, 60000)

test('a team that cannot be told does not stop the others', async () => {
  const brokenOwner = await insertTeamWithFacilitator()
  const owner = await insertTeamWithFacilitator()
  await markedIds()
  const brokenMeetingId = await seedBareMeeting(brokenOwner.teamId, {lastActivityAt: daysAgo(70)})
  const meetingId = await seedBareMeeting(owner.teamId, {lastActivityAt: daysAgo(70)})
  await setFacilitator([brokenMeetingId], brokenOwner.userId)
  await setFacilitator([meetingId], owner.userId)
  const restoreInsert = failNoticesFor(brokenOwner.teamId)
  const loggedFailures = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  try {
    await markIdleMeetings()
  } finally {
    restoreInsert()
    loggedFailures.mockRestore()
  }
  expect(await getAutoEndsAt(brokenMeetingId)).toBeNull()
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
  expect(await endingSoonNotifications(owner.teamId)).toHaveLength(1)
  expect(await endingSoonNotifications(brokenOwner.teamId)).toEqual([])
}, 60000)

test('someone who has left the team is not notified', async () => {
  const owner = await signUp()
  const [writer, departedWriter] = await Promise.all([addTeammate(owner), addTeammate(owner)])
  const meetingId = await startRetro(owner)
  const promptId = await getFirstPromptId(meetingId)
  await joinAndReflect(writer, meetingId, promptId)
  await joinAndReflect(departedWriter, meetingId, promptId)
  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: false})
    .where('id', '=', TeamMemberId.join(owner.teamId, departedWriter.userId))
    .execute()
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  expect(await notifiedUserIds(owner.teamId)).toEqual([owner.userId, writer.userId].sort())
}, 120000)

test('a meeting nobody facilitates or contributed to is told to the lead of its team', async () => {
  const oldestMember = await insertTeamWithFacilitator()
  const lead = await insertTeammate(oldestMember.teamId)
  await getKysely()
    .updateTable('TeamMember')
    .set({isLead: true})
    .where('id', '=', TeamMemberId.join(oldestMember.teamId, lead))
    .execute()
  await markedIds()
  const meetingId = await seedBareMeeting(oldestMember.teamId, {lastActivityAt: daysAgo(70)})
  await markIdleMeetings()
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
  expect(await endingSoonNotifications(oldestMember.teamId)).toEqual([
    expect.objectContaining({userId: lead, meetingId, meetingCount: 1})
  ])
}, 60000)

test('when everyone who facilitated or contributed has left the team, the default facilitator is told', async () => {
  const departedFacilitator = await insertTeamWithFacilitator()
  const {teamId} = departedFacilitator
  const departedContributor = await insertTeammate(teamId)
  const remainingMember = await insertTeammate(teamId)
  await markedIds()
  const meetingId = await seedBareMeeting(teamId, {lastActivityAt: daysAgo(70)})
  await setFacilitator([meetingId], departedFacilitator.userId)
  await setPhases(meetingId, [
    {phaseType: 'ESTIMATE', stages: [{scores: [{userId: departedContributor}]}]}
  ])
  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: false})
    .where('id', 'in', [
      TeamMemberId.join(teamId, departedFacilitator.userId),
      TeamMemberId.join(teamId, departedContributor)
    ])
    .execute()
  await markIdleMeetings()
  expect(await getAutoEndsAt(meetingId)).not.toBeNull()
  expect(await endingSoonNotifications(teamId)).toEqual([
    expect.objectContaining({userId: remainingMember, meetingId, meetingCount: 1})
  ])
}, 60000)

test("a recipient's count is of their own meetings, not of every meeting marked for the team", async () => {
  const facilitator = await insertTeamWithFacilitator()
  const {teamId} = facilitator
  const otherFacilitator = await insertTeammate(teamId)
  await markedIds()
  const [firstId, secondId, thirdId, otherId] = (await Promise.all(
    [70, 80, 65, 400].map((days) => seedBareMeeting(teamId, {lastActivityAt: daysAgo(days)}))
  )) as [string, string, string, string]
  await setFacilitator([firstId, secondId, thirdId], facilitator.userId)
  await setFacilitator([otherId], otherFacilitator)
  await setPhases(firstId, [
    {phaseType: 'ESTIMATE', stages: [{scores: [{userId: otherFacilitator}]}]}
  ])
  await markIdleMeetings()
  const notifications = await endingSoonNotifications(teamId)
  expect(notifications).toHaveLength(2)
  expect(notifications).toEqual(
    expect.arrayContaining([
      expect.objectContaining({userId: facilitator.userId, meetingId: secondId, meetingCount: 3}),
      expect.objectContaining({userId: otherFacilitator, meetingId: otherId, meetingCount: 2})
    ])
  )
}, 60000)

test('the notification carries the live deadline, which a rescue clears', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  const [notification] = await endingSoonNotifications(owner.teamId)
  const notificationId = notification!.id
  const markedAutoEndsAt = (await getAutoEndsAt(meetingId))!
  const read = async () =>
    (await send(owner.cookie, ENDING_SOON_NOTIFICATION, {id: notificationId})).viewer.notification
  expect(await read()).toEqual({
    __typename: 'NotifyMeetingEndingSoon',
    id: notificationId,
    type: 'MEETING_ENDING_SOON',
    status: 'UNREAD',
    meetingCount: 1,
    meeting: {id: meetingId, autoEndsAt: markedAutoEndsAt.toISOString(), endedAt: null}
  })
  await touchMeetingActivity(meetingId)
  expect((await read()).meeting).toEqual({id: meetingId, autoEndsAt: null, endedAt: null})
}, 60000)

test('the email digest leaves the notice out', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  expect(await notifiedUserIds(owner.teamId)).toEqual([owner.userId])
  const control = await signUp()
  const controlMeetingId = await startRetro(control)
  await getKysely()
    .insertInto('Notification')
    .values({
      id: generateUID(),
      type: 'MEETING_STAGE_TIME_LIMIT_END',
      userId: control.userId,
      meetingId: controlMeetingId
    })
    .execute()
  const digest = await sendIntranet({query: SEND_BATCH_NOTIFICATION_EMAILS})
  expect(digest.errors).toBeUndefined()
  const digestEmails = (digest.data.sendBatchNotificationEmails as string[]).filter((email) =>
    [owner.email, control.email].includes(email)
  )
  expect(digestEmails).toEqual([control.email])
}, 60000)

test('the notice is not an event a user can opt out of', async () => {
  expect(getNotificationEvent({type: 'MEETING_ENDING_SOON', involvement: null})).toBeNull()
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  const pg = getKysely()
  await pg
    .updateTable('TeamMember')
    .set({isNotificationMuted: true})
    .where('id', '=', TeamMemberId.join(owner.teamId, owner.userId))
    .execute()
  await pg
    .insertInto('NotificationPreference')
    .values(
      Object.keys(notificationEventWays).map((event) => ({
        userId: owner.userId,
        teamId: null,
        event: event as keyof typeof notificationEventWays,
        ways: []
      }))
    )
    .execute()
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  expect(await endingSoonNotifications(owner.teamId)).toEqual([
    expect.objectContaining({userId: owner.userId, meetingId, meetingCount: 1})
  ])
}, 60000)

const AUTO_ENDED_NOTIFICATION = `
  query AutoEndedNotification($id: ID!) {
    viewer {
      notification(id: $id) {
        __typename
        id
        type
        status
        ... on NotifyMeetingAutoEnded {
          meetingCount
          meeting {
            id
            endedAt
            summaryPageId
          }
        }
      }
    }
  }
`

test('ending a meeting notifies its facilitator once, and a second sweep does not', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await makeMeetingsDue([meetingId])
  expect(await endedIds()).toContain(meetingId)
  expect(await autoEndedNotifications(owner.teamId)).toEqual([
    {
      id: expect.any(String),
      userId: owner.userId,
      teamId: owner.teamId,
      meetingId,
      meetingCount: 1,
      status: 'UNREAD'
    }
  ])
  await endedIds()
  expect(await autoEndedNotifications(owner.teamId)).toHaveLength(1)
}, 60000)

test('a sweep that ends nothing notifies no one', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(10)})
  await endedIds()
  expect(await getEndedAt(meetingId)).toBeNull()
  expect(await autoEndedNotifications(owner.teamId)).toEqual([])
}, 60000)

test('notifies the facilitator and the teammates who contributed, not the whole team', async () => {
  const owner = await signUp()
  const [writer, bystander] = await Promise.all([addTeammate(owner), addTeammate(owner)])
  const meetingId = await startRetro(owner)
  await joinAndReflect(writer, meetingId, await getFirstPromptId(meetingId))
  await send(bystander.cookie, JOIN_MEETING, {meetingId})
  await makeMeetingsDue([meetingId])
  await endedIds()
  const notifications = await autoEndedNotifications(owner.teamId)
  expect(notifications.map(({userId}) => userId).sort()).toEqual(
    [owner.userId, writer.userId].sort()
  )
}, 120000)

test('one notice per person per team, naming their longest idle meeting and counting only their own', async () => {
  const owner = await signUp()
  const teammate = await addTeammate(owner)
  const [retroId, teamPromptId, checkInId] = await Promise.all([
    startMeeting(owner, 'retrospective'),
    startMeeting(owner, 'teamPrompt'),
    startMeeting(owner, 'action')
  ])
  await setFacilitator([checkInId], teammate.userId)
  await Promise.all([
    setIdleClock(retroId, {lastActivityAt: daysAgo(200), autoEndsAt: daysAgo(3)}),
    setIdleClock(checkInId, {lastActivityAt: daysAgo(300), autoEndsAt: daysAgo(2)}),
    setIdleClock(teamPromptId, {lastActivityAt: daysAgo(500), autoEndsAt: daysAgo(1)})
  ])
  expect(await endedIds()).toEqual(expect.arrayContaining([retroId, teamPromptId, checkInId]))
  const notifications = await autoEndedNotifications(owner.teamId)
  expect(notifications).toHaveLength(2)
  expect(notifications).toEqual(
    expect.arrayContaining([
      expect.objectContaining({userId: owner.userId, meetingId: teamPromptId, meetingCount: 2}),
      expect.objectContaining({userId: teammate.userId, meetingId: checkInId, meetingCount: 1})
    ])
  )
}, 120000)

test('each team is told about its own meetings', async () => {
  const [firstOwner, secondOwner] = await Promise.all([signUp(), signUp()])
  const firstMeetingId = await startRetro(firstOwner)
  const secondMeetingId = await startRetro(secondOwner)
  await makeMeetingsDue([firstMeetingId, secondMeetingId])
  await endedIds()
  expect(await autoEndedNotifications(firstOwner.teamId)).toEqual([
    expect.objectContaining({
      userId: firstOwner.userId,
      meetingId: firstMeetingId,
      meetingCount: 1
    })
  ])
  expect(await autoEndedNotifications(secondOwner.teamId)).toEqual([
    expect.objectContaining({
      userId: secondOwner.userId,
      meetingId: secondMeetingId,
      meetingCount: 1
    })
  ])
}, 120000)

test('a meeting nobody facilitates is told to the default facilitator of its team once it has ended', async () => {
  const owner = await signUp()
  const meetingId = await abandonMeeting(owner)
  await makeMeetingsDue([meetingId])
  expect(await endedIds()).toContain(meetingId)
  expect(await autoEndedNotifications(owner.teamId)).toEqual([
    expect.objectContaining({userId: owner.userId, meetingId, meetingCount: 1})
  ])
}, 60000)

test('a notice that cannot be written leaves the meeting ended and the others told', async () => {
  const [brokenOwner, owner] = await Promise.all([signUp(), signUp()])
  const brokenMeetingId = await startRetro(brokenOwner)
  const meetingId = await startRetro(owner)
  await makeMeetingsDue([brokenMeetingId, meetingId])
  const restoreInsert = failNoticesFor(brokenOwner.teamId)
  const loggedFailures = jest.spyOn(Logger, 'error').mockImplementation(() => {})
  let ended: string[] = []
  try {
    ended = await endedIds()
    expect(loggedFailures).toHaveBeenCalled()
  } finally {
    restoreInsert()
    loggedFailures.mockRestore()
  }
  expect(ended).toEqual(expect.arrayContaining([brokenMeetingId, meetingId]))
  expect(await getEndedAt(brokenMeetingId)).not.toBeNull()
  expect(await autoEndedNotifications(brokenOwner.teamId)).toEqual([])
  expect(await autoEndedNotifications(owner.teamId)).toHaveLength(1)
}, 120000)

test('the notification carries the meeting as it is shown, with its summary', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await makeMeetingsDue([meetingId])
  await endedIds()
  const [notification] = await autoEndedNotifications(owner.teamId)
  const {summaryPageId} = await getMeetingClock(meetingId)
  expect(summaryPageId).not.toBeNull()
  const {viewer} = await send(owner.cookie, AUTO_ENDED_NOTIFICATION, {id: notification!.id})
  expect(viewer.notification).toEqual({
    __typename: 'NotifyMeetingAutoEnded',
    id: notification!.id,
    type: 'MEETING_AUTO_ENDED',
    status: 'UNREAD',
    meetingCount: 1,
    meeting: {id: meetingId, endedAt: expect.any(String), summaryPageId: expect.any(String)}
  })
}, 60000)

const VISIBLE_NOTIFICATIONS = `
  query VisibleNotifications($id: ID!) {
    viewer {
      unreadNotificationCount
      notification(id: $id) {
        id
      }
      notificationList(first: 50) {
        edges {
          node {
            type
          }
        }
      }
    }
  }
`

const readVisibleNotifications = async (owner: Member, notificationId: string) => {
  const {viewer} = await send(owner.cookie, VISIBLE_NOTIFICATIONS, {id: notificationId})
  return {
    unreadCount: viewer.unreadNotificationCount as number,
    isFetchable: viewer.notification !== null,
    listedTypes: viewer.notificationList.edges.map(
      ({node}: {node: {type: string}}) => node.type
    ) as string[]
  }
}

test('once a meeting has ended, its ending-soon notice is hidden and the auto-ended notice stands alone', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  const [warning] = await endingSoonNotifications(owner.teamId)
  const warningId = warning!.id
  const whileMarked = await readVisibleNotifications(owner, warningId)
  expect(whileMarked.listedTypes).toEqual(['MEETING_ENDING_SOON'])
  expect(whileMarked.isFetchable).toBe(true)

  await makeMeetingsDue([meetingId], daysAgo(70))
  await endedIds()
  const afterEnd = await readVisibleNotifications(owner, warningId)
  expect(afterEnd.listedTypes).toEqual(['MEETING_AUTO_ENDED'])
  expect(afterEnd.isFetchable).toBe(false)
  expect(afterEnd.unreadCount).toBe(whileMarked.unreadCount)
  expect(await endingSoonNotifications(owner.teamId)).toHaveLength(1)
}, 60000)

test('a rescued meeting keeps its ending-soon notice', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await setIdleClock(meetingId, {lastActivityAt: daysAgo(70)})
  await markedIds()
  const [warning] = await endingSoonNotifications(owner.teamId)
  const before = await readVisibleNotifications(owner, warning!.id)
  await touchMeetingActivity(meetingId)
  expect(await getAutoEndsAt(meetingId)).toBeNull()
  expect(await readVisibleNotifications(owner, warning!.id)).toEqual({
    ...before,
    isFetchable: true,
    listedTypes: ['MEETING_ENDING_SOON']
  })
}, 60000)

test('someone who has left the team can no longer read the auto-ended notice', async () => {
  const owner = await signUp()
  const teammate = await addTeammate(owner)
  const meetingId = await startRetro(owner)
  await setFacilitator([meetingId], teammate.userId)
  await makeMeetingsDue([meetingId])
  await endedIds()
  const notification = (await autoEndedNotifications(owner.teamId)).find(
    ({userId}) => userId === teammate.userId
  )
  const notificationId = notification!.id
  const whileOnTeam = await readVisibleNotifications(teammate, notificationId)
  expect(whileOnTeam.isFetchable).toBe(true)
  expect(whileOnTeam.listedTypes).toContain('MEETING_AUTO_ENDED')

  await getKysely()
    .updateTable('TeamMember')
    .set({isNotRemoved: false})
    .where('id', '=', TeamMemberId.join(owner.teamId, teammate.userId))
    .execute()
  const leaverSession = {
    ...teammate,
    cookie: toAuthCookie(new AuthToken({sub: teammate.userId, tms: [teammate.teamId]}))
  }
  const readingAfterLeaving = await readVisibleNotifications(leaverSession, notificationId)
  expect(readingAfterLeaving.isFetchable).toBe(false)
  expect(readingAfterLeaving.listedTypes).not.toContain('MEETING_AUTO_ENDED')
  expect(readingAfterLeaving.unreadCount).toBe(whileOnTeam.unreadCount - 1)
}, 60000)

test('the email digest leaves the auto-ended notice out', async () => {
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  await makeMeetingsDue([meetingId])
  await endedIds()
  expect((await autoEndedNotifications(owner.teamId)).map(({userId}) => userId)).toEqual([
    owner.userId
  ])
  const control = await signUp()
  const controlMeetingId = await startRetro(control)
  await getKysely()
    .insertInto('Notification')
    .values({
      id: generateUID(),
      type: 'MEETING_STAGE_TIME_LIMIT_END',
      userId: control.userId,
      meetingId: controlMeetingId
    })
    .execute()
  const digest = await sendIntranet({query: SEND_BATCH_NOTIFICATION_EMAILS})
  expect(digest.errors).toBeUndefined()
  const digestEmails = (digest.data.sendBatchNotificationEmails as string[]).filter((email) =>
    [owner.email, control.email].includes(email)
  )
  expect(digestEmails).toEqual([control.email])
}, 60000)

test('the auto-ended notice is not an event a user can opt out of', async () => {
  expect(getNotificationEvent({type: 'MEETING_AUTO_ENDED', involvement: null})).toBeNull()
  const owner = await signUp()
  const meetingId = await startRetro(owner)
  const pg = getKysely()
  await pg
    .updateTable('TeamMember')
    .set({isNotificationMuted: true})
    .where('id', '=', TeamMemberId.join(owner.teamId, owner.userId))
    .execute()
  await pg
    .insertInto('NotificationPreference')
    .values(
      Object.keys(notificationEventWays).map((event) => ({
        userId: owner.userId,
        teamId: null,
        event: event as keyof typeof notificationEventWays,
        ways: []
      }))
    )
    .execute()
  await makeMeetingsDue([meetingId])
  await endedIds()
  expect(await autoEndedNotifications(owner.teamId)).toEqual([
    expect.objectContaining({userId: owner.userId, meetingId, meetingCount: 1})
  ])
}, 60000)
