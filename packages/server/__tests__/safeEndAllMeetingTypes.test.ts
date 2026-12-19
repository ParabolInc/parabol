jest.mock('../graphql/public/rootSchema', () => ({
  __esModule: true,
  default: {},
  githubRequest: jest.fn(),
  gitlabRequest: jest.fn(),
  linearRequest: jest.fn()
}))

jest.mock('../utils/publish', () => jest.fn())

jest.mock('../graphql/mutations/helpers/syncRetrosWithTeamHealthCheck', () =>
  jest.fn(jest.requireActual('../graphql/mutations/helpers/syncRetrosWithTeamHealthCheck').default)
)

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

import {
  GraphQLObjectType,
  type GraphQLResolveInfo,
  GraphQLSchema,
  GraphQLString,
  graphql
} from 'graphql'
import AuthToken from '../database/types/AuthToken'
import {getNewDataLoader} from '../dataloader/getNewDataLoader'
import safeEndCheckIn from '../graphql/mutations/helpers/safeEndCheckIn'
import safeEndRetrospective from '../graphql/mutations/helpers/safeEndRetrospective'
import safeEndSprintPoker from '../graphql/mutations/helpers/safeEndSprintPoker'
import safeEndTeamHealth from '../graphql/mutations/helpers/safeEndTeamHealth'
import safeEndTeamPrompt from '../graphql/mutations/helpers/safeEndTeamPrompt'
import syncRetrosWithTeamHealthCheck from '../graphql/mutations/helpers/syncRetrosWithTeamHealthCheck'
import getKysely from '../postgres/getKysely'
import {selectNewMeetings} from '../postgres/select'
import getRedis from '../utils/getRedis'
import {sendPublic, signUp} from './common'

type MeetingType = 'action' | 'poker' | 'retrospective' | 'teamPrompt' | 'teamHealth'

const START_CHECK_IN = `
  mutation StartCheckIn($teamId: ID!) {
    startCheckIn(teamId: $teamId) {
      meeting {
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

const START_RETROSPECTIVE = `
  mutation StartRetrospective($teamId: ID!) {
    startRetrospective(teamId: $teamId) {
      meeting {
        id
      }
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

const seedMeeting = async ({meetingType}: {meetingType: MeetingType}) => {
  const owner = await signUp()
  const start = async (query: string, variables: Record<string, unknown>) => {
    const started = await sendPublic({query, variables, cookie: owner.cookie})
    expect(started.errors).toBeUndefined()
    return started.data
  }
  const {teamId} = owner
  switch (meetingType) {
    case 'action':
      return (await start(START_CHECK_IN, {teamId})).startCheckIn.meeting.id as string
    case 'poker':
      return (await start(START_SPRINT_POKER, {teamId})).startSprintPoker.meetingId as string
    case 'retrospective':
      return (await start(START_RETROSPECTIVE, {teamId})).startRetrospective.meeting.id as string
    case 'teamPrompt':
      return (await start(START_TEAM_PROMPT, {teamId})).startTeamPrompt.meeting.id as string
    case 'teamHealth':
      return (
        await start(START_TEAM_HEALTH, {
          teamIds: [teamId],
          templateId: 'googleProjectAristotleTemplate'
        })
      ).startTeamHealth.meetings[0].id as string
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

const endMeetingHeadlessly = async (meetingId: string) => {
  const meeting = await selectNewMeetings().where('id', '=', meetingId).executeTakeFirstOrThrow()
  const {facilitatorUserId, teamId} = meeting
  const dataLoader = getNewDataLoader('safeEndAllMeetingTypes')
  try {
    const authToken = new AuthToken({sub: facilitatorUserId!, tms: [teamId], rol: 'impersonate'})
    const context = {authToken, dataLoader, ip: '127.0.0.1'}
    const info = await getResolveInfo()
    const args = {context, info, isSeriesEnd: false}
    switch (meeting.meetingType) {
      case 'action':
        return await safeEndCheckIn({...args, meeting})
      case 'poker':
        return await safeEndSprintPoker({...args, meeting})
      case 'retrospective':
        return await safeEndRetrospective({...args, meeting})
      case 'teamPrompt':
        return await safeEndTeamPrompt({...args, meeting})
      case 'teamHealth':
        return await safeEndTeamHealth({...args, meeting})
    }
  } finally {
    dataLoader.dispose()
  }
}

// Team Health updates open retros in the background. Let those queries finish before Jest closes the pool.
afterEach(async () => {
  await Promise.all(jest.mocked(syncRetrosWithTeamHealthCheck).mock.results.map(({value}) => value))
})

afterAll(async () => {
  await getRedis().quit()
})

const getEndedMeeting = (meetingId: string) =>
  getKysely()
    .selectFrom('NewMeeting')
    .select(['endedAt', 'summaryPageId'])
    .where('id', '=', meetingId)
    .executeTakeFirstOrThrow()

test.each(['action', 'poker', 'retrospective', 'teamPrompt', 'teamHealth'] as const)(
  '%s can be ended without a request context',
  async (meetingType) => {
    const meetingId = await seedMeeting({meetingType})
    await endMeetingHeadlessly(meetingId)
    const {endedAt, summaryPageId} = await getEndedMeeting(meetingId)
    expect(endedAt).not.toBeNull()
    expect(summaryPageId).not.toBeNull()
  },
  60000
)
