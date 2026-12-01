import dayjs from 'dayjs'
import {sql} from 'kysely'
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

const connectGmeet = (userId: string, teamId: string) =>
  connectIntegration(userId, teamId, {
    service: 'gmeet',
    serverBaseUrl: 'https://oauth2.googleapis.com'
  })

const setLastActivity = async (meetingId: string, daysAgo: number, scheduledEndTime?: Date) => {
  await getKysely()
    .transaction()
    .execute(async (trx) => {
      await sql`ALTER TABLE "NewMeeting" DISABLE TRIGGER "update_NewMeeting_updatedAt"`.execute(trx)
      await trx
        .updateTable('NewMeeting')
        .set({
          updatedAt: new Date(Date.now() - daysAgo * DAY),
          ...(scheduledEndTime ? {scheduledEndTime} : {})
        })
        .where('id', '=', meetingId)
        .execute()
      await sql`ALTER TABLE "NewMeeting" ENABLE TRIGGER "update_NewMeeting_updatedAt"`.execute(trx)
    })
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

test('a meeting a person ends 8 days after its last update schedules no Meet transcript; one ended 6 days after still does', async () => {
  const owner = await signUp()
  await connectGmeet(owner.userId, owner.teamId)
  const idleMeetingId = await startRetrospective(owner)
  const recentMeetingId = await startSprintPoker(owner)
  await setLastActivity(idleMeetingId, 8)
  await setLastActivity(recentMeetingId, 6)

  const idleEnd = await sendPublic({
    query: END_RETROSPECTIVE,
    variables: {meetingId: idleMeetingId},
    cookie: owner.cookie
  })
  const recentEnd = await sendPublic({
    query: END_SPRINT_POKER,
    variables: {meetingId: recentMeetingId},
    cookie: owner.cookie
  })
  expect(idleEnd.errors).toBeUndefined()
  expect(recentEnd.errors).toBeUndefined()

  await waitForTranscriptJob(recentMeetingId)
  expect(await countTranscriptJobs(idleMeetingId)).toBe(0)
  await getKysely()
    .deleteFrom('ScheduledJob')
    .where('meetingId', 'in', [idleMeetingId, recentMeetingId])
    .execute()
}, 60000)

test('a meeting the recurrence job ends 8 days after its last update still looks for a Meet transcript', async () => {
  const owner = await signUp()
  await connectGmeet(owner.userId, owner.teamId)
  const meetingId = await startRetrospective(owner)
  await setLastActivity(meetingId, 8, new Date(Date.now() - ms('5m')))
  expect((await processRecurrence()).errors).toBeUndefined()
  await waitForTranscriptJob(meetingId)
  await getKysely().deleteFrom('ScheduledJob').where('meetingId', '=', meetingId).execute()
}, 60000)

test('a meeting Start now ends 8 days after its last update still looks for a Meet transcript', async () => {
  const owner = await signUp()
  await connectGmeet(owner.userId, owner.teamId)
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
