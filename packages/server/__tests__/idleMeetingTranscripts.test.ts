import dayjs from 'dayjs'
import ms from 'ms'
import {toDateTime} from 'parabol-client/shared/rruleUtil'
import getKysely from '../postgres/getKysely'
import {connectIntegration, processRecurrence, sendPublic, signUp} from './common'

type Member = Awaited<ReturnType<typeof signUp>>

const DAY = ms('1d')

const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const immediateRrule = () => {
  const start = dayjs().utc().add(5, 'second')
  return `DTSTART;TZID=UTC:${toDateTime(start, 'UTC')}
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=${WEEKDAY_CODES[start.day()]}`
}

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

const START_CHECK_IN = `
  mutation StartCheckIn($teamId: ID!) {
    startCheckIn(teamId: $teamId) {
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

const END_CHECK_IN = `
  mutation EndCheckIn($meetingId: ID!) {
    endCheckIn(meetingId: $meetingId) {
      __typename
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

const startRetrospective = async (owner: Member) => {
  const started = await sendPublic({
    query: START_RETROSPECTIVE,
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })
  expect(started.errors).toBeUndefined()
  return started.data.startRetrospective.meeting.id as string
}

const startSprintPoker = async (owner: Member) => {
  const started = await sendPublic({
    query: START_SPRINT_POKER,
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })
  expect(started.errors).toBeUndefined()
  return started.data.startSprintPoker.meetingId as string
}

const startCheckIn = async (owner: Member) => {
  const started = await sendPublic({
    query: START_CHECK_IN,
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })
  expect(started.errors).toBeUndefined()
  return started.data.startCheckIn.meeting.id as string
}

const startTeamPrompt = async (owner: Member) => {
  const started = await sendPublic({
    query: START_TEAM_PROMPT,
    variables: {teamId: owner.teamId},
    cookie: owner.cookie
  })
  expect(started.errors).toBeUndefined()
  return started.data.startTeamPrompt.meeting.id as string
}

const startTeamHealth = async (owner: Member) => {
  const started = await sendPublic({
    query: START_TEAM_HEALTH,
    variables: {teamIds: [owner.teamId], templateId: 'googleProjectAristotleTemplate'},
    cookie: owner.cookie
  })
  expect(started.errors).toBeUndefined()
  return started.data.startTeamHealth.meetings[0].id as string
}

const meetingKinds = [
  {meetingType: 'retrospective', start: startRetrospective, endQuery: END_RETROSPECTIVE},
  {meetingType: 'action', start: startCheckIn, endQuery: END_CHECK_IN},
  {meetingType: 'poker', start: startSprintPoker, endQuery: END_SPRINT_POKER},
  {meetingType: 'teamPrompt', start: startTeamPrompt, endQuery: END_TEAM_PROMPT},
  {meetingType: 'teamHealth', start: startTeamHealth, endQuery: END_TEAM_HEALTH}
]

const connectGmeet = (userId: string) =>
  connectIntegration(userId, {
    service: 'gmeet',
    serverBaseUrl: 'https://oauth2.googleapis.com'
  })

const setLastActivity = async (meetingId: string, daysAgo: number, scheduledEndTime?: Date) => {
  await getKysely()
    .updateTable('NewMeeting')
    .set({
      lastActivityAt: new Date(Date.now() - daysAgo * DAY),
      ...(scheduledEndTime ? {scheduledEndTime} : {})
    })
    .where('id', '=', meetingId)
    .execute()
}

const countTranscriptJobs = async (meetingId: string) => {
  const {count} = await getKysely()
    .selectFrom('ScheduledJob')
    .select(({fn}) => fn.countAll().as('count'))
    .where('meetingId', '=', meetingId)
    .where('type', '=', 'MEET_TRANSCRIPT')
    .executeTakeFirstOrThrow()
  return Number(count)
}

const waitForTranscriptJob = async (meetingId: string) => {
  const deadline = Date.now() + ms('10s')
  while (Date.now() < deadline && (await countTranscriptJobs(meetingId)) === 0) {
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  expect(await countTranscriptJobs(meetingId)).toBe(1)
}

test.each(meetingKinds)(
  '$meetingType idle for 8 days schedules no Meet transcript even though it was just edited; one idle for 6 days still does',
  async ({start, endQuery}) => {
    const idleOwner = await signUp()
    const recentOwner = await signUp()
    await Promise.all([connectGmeet(idleOwner.userId), connectGmeet(recentOwner.userId)])
    const idleMeetingId = await start(idleOwner)
    const recentMeetingId = await start(recentOwner)
    await setLastActivity(idleMeetingId, 8)
    await setLastActivity(recentMeetingId, 6)

    const idleEnd = await sendPublic({
      query: endQuery,
      variables: {meetingId: idleMeetingId},
      cookie: idleOwner.cookie
    })
    const recentEnd = await sendPublic({
      query: endQuery,
      variables: {meetingId: recentMeetingId},
      cookie: recentOwner.cookie
    })
    expect(idleEnd.errors).toBeUndefined()
    expect(recentEnd.errors).toBeUndefined()

    await waitForTranscriptJob(recentMeetingId)
    expect(await countTranscriptJobs(idleMeetingId)).toBe(0)
    await getKysely()
      .deleteFrom('ScheduledJob')
      .where('meetingId', 'in', [idleMeetingId, recentMeetingId])
      .execute()
  },
  60000
)

test('a meeting the recurrence job ends 8 days after its last activity still looks for a Meet transcript', async () => {
  const owner = await signUp()
  await connectGmeet(owner.userId)
  const meetingId = await startRetrospective(owner)
  await setLastActivity(meetingId, 8, new Date(Date.now() - ms('5m')))
  expect((await processRecurrence()).errors).toBeUndefined()
  await waitForTranscriptJob(meetingId)
  await getKysely().deleteFrom('ScheduledJob').where('meetingId', '=', meetingId).execute()
}, 60000)

test('a meeting Start now ends 8 days after its last activity still looks for a Meet transcript', async () => {
  const owner = await signUp()
  await connectGmeet(owner.userId)
  const started = await sendPublic({
    query: START_RETRO,
    variables: {teamId: owner.teamId, rrule: immediateRrule()},
    cookie: owner.cookie
  })
  const {id: meetingId, meetingSeries} = started.data.startRetrospective.meeting
  await setLastActivity(meetingId, 8)
  const startedNow = await sendPublic({
    query: START_SERIES_NOW,
    variables: {meetingSeriesId: meetingSeries.id},
    cookie: owner.cookie
  })
  expect(startedNow.errors).toBeUndefined()
  await waitForTranscriptJob(meetingId)
  await getKysely().deleteFrom('ScheduledJob').where('meetingId', '=', meetingId).execute()
}, 60000)
