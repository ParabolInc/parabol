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

jest.mock('../graphql/mutations/helpers/sweepIdleMeetings', () => ({
  __esModule: true,
  SWEEP_BATCH_SIZE: 25,
  markIdleMeetings: jest.fn(),
  endMarkedMeetings: jest.fn()
}))

import dayjs from 'dayjs'
import {
  GraphQLObjectType,
  type GraphQLResolveInfo,
  GraphQLSchema,
  GraphQLString,
  graphql
} from 'graphql'
import {toDateTime} from '../../client/shared/rruleUtil'
import AuthToken from '../database/types/AuthToken'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import {endMarkedMeetings, markIdleMeetings} from '../graphql/mutations/helpers/sweepIdleMeetings'
import processRecurrence from '../graphql/private/mutations/processRecurrence'
import getKysely from '../postgres/getKysely'
import getPubSub from '../utils/getPubSub'
import getRedis from '../utils/getRedis'
import {Logger} from '../utils/Logger'
import {signUp} from './common'

// the resolver is the unit under test, because the sweep it calls has to be made to throw, and no
// HTTP call could reach a mock of it
if (typeof processRecurrence !== 'function') throw new Error('processRecurrence is not a resolver')
const runResolver = processRecurrence

const markIdleMeetingsMock = jest.mocked(markIdleMeetings)
const endMarkedMeetingsMock = jest.mocked(endMarkedMeetings)

// checkSequential locks on info.fieldName, so the probe field carries the real name to stay mutually
// exclusive with the processRecurrence calls other suites make over HTTP
const getResolveInfo = async () => {
  const resolveInfos: GraphQLResolveInfo[] = []
  const schema = new GraphQLSchema({
    query: new GraphQLObjectType({
      name: 'Query',
      fields: {
        processRecurrence: {
          type: GraphQLString,
          resolve: (_source, _args, _context, info) => {
            resolveInfos.push(info)
            return null
          }
        }
      }
    })
  })
  await graphql({schema, source: '{processRecurrence}'})
  return resolveInfos[0]!
}

// starts two days ago & recurs daily, so an occurrence is always due
const dueRecurrenceRule = () => {
  const startDate = dayjs().utc().subtract(2, 'day').set('hour', 9)
  return `DTSTART:${toDateTime(startDate, 'UTC')}
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE,TH,FR,SA,SU`
}

const createDueSeries = (teamId: string, facilitatorId: string) =>
  getKysely()
    .insertInto('MeetingSeries')
    .values({
      meetingType: 'teamPrompt',
      title: 'Daily Standup',
      recurrenceRule: dueRecurrenceRule(),
      duration: 24 * 60,
      teamId,
      facilitatorId,
      // backdated so the rrule has an unused occurrence between creation & now
      createdAt: dayjs().utc().subtract(25, 'hour').toDate()
    })
    .returning('id')
    .executeTakeFirstOrThrow()

const seriesMeetingIds = (meetingSeriesId: number) =>
  getKysely()
    .selectFrom('NewMeeting')
    .select('id')
    .where('meetingSeriesId', '=', meetingSeriesId)
    .execute()

const runProcessRecurrence = async () => {
  const dataLoader = getNewDataLoader('processRecurrenceSweepFailure')
  try {
    const authToken = new AuthToken({sub: 'parabolAIUser', tms: [], rol: 'su'})
    const context = {authToken, dataLoader, ip: '127.0.0.1'}
    const info = await getResolveInfo()
    for (let attempt = 0; attempt < 200; attempt++) {
      try {
        return await runResolver({}, {}, context, info)
      } catch (e) {
        if (!(e instanceof Error) || !e.message.includes('is already running')) throw e
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
    }
    throw new Error('processRecurrence never got its lock')
  } finally {
    dataLoader.dispose()
  }
}

beforeEach(() => {
  markIdleMeetingsMock.mockReset().mockResolvedValue([])
  endMarkedMeetingsMock.mockReset().mockResolvedValue([])
})

afterAll(() => {
  // a run that threw before it published never built the pubSub clients, so each one is optional
  const {publisher, subscriber} = getPubSub()
  ;[publisher, subscriber, getRedis()].forEach((redis) => redis?.stream.unref())
})

// Regression: the sweep's two statements used to run before the block that starts the series, and
// nothing caught them, so a lock wait or statement timeout in either one skipped every recurring
// meeting that run
test.each([
  ['marks the idle meetings', markIdleMeetingsMock, 'markIdleMeetings'],
  ['ends the marked ones', endMarkedMeetingsMock, 'endMarkedMeetings']
])(
  'a run whose sweep throws where it %s still starts the recurring meetings',
  async (_phaseName, failingPhase, op) => {
    const lead = await signUp()
    const series = await createDueSeries(lead.teamId, lead.userId)
    failingPhase.mockRejectedValue(new Error('canceling statement due to statement timeout'))
    const loggedFailures = jest.spyOn(Logger, 'error').mockImplementation(() => {})
    try {
      const res = await runProcessRecurrence()
      expect(res.idleMeetingsMarked).toBe(0)
      expect(res.idleMeetingsEnded).toBe(0)
      expect(loggedFailures).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({tags: {op}})
      )
    } finally {
      loggedFailures.mockRestore()
    }
    expect(await seriesMeetingIds(series.id)).toHaveLength(1)
  },
  60000
)
