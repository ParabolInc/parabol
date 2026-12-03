import dayjs from 'dayjs'
import MeetingSeriesId from 'parabol-client/shared/gqlIds/MeetingSeriesId'
import {toDateTime} from 'parabol-client/shared/rruleUtil'
import getKysely from '../postgres/getKysely'
import {getMeetingSettingsId, sendPublic, signUp} from './common'

const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const immediateRrule = () => {
  const start = dayjs().utc().add(5, 'second')
  return `DTSTART;TZID=UTC:${toDateTime(start, 'UTC')}
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=${WEEKDAY_CODES[start.day()]}`
}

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

const SWITCH_MEETING_TEMPLATE = `
  mutation SwitchMeetingTemplate($settingsId: ID!, $meetingId: ID!, $templateId: ID!) {
    setMeetingSettings(settingsId: $settingsId, meetingId: $meetingId, templateId: $templateId) {
      meeting {
        id
      }
    }
  }
`

const END_RETRO = `
  mutation EndRetro($meetingId: ID!) {
    endRetrospective(meetingId: $meetingId) {
      __typename
    }
  }
`

const START_SERIES_NOW = `
  mutation StartMeetingSeriesNow($meetingSeriesId: ID!) {
    startMeetingSeriesNow(meetingSeriesId: $meetingSeriesId) {
      meeting {
        id
        ... on RetrospectiveMeeting {
          templateId
        }
      }
    }
  }
`

test('switching a recurring retro’s template changes its series template, and the next retro uses it', async () => {
  const owner = await signUp()
  const auth = {cookie: owner.cookie}
  const started = await sendPublic({
    query: START_RETRO,
    variables: {teamId: owner.teamId, rrule: immediateRrule()},
    ...auth
  })
  expect(started.errors).toBeUndefined()
  const {meeting} = started.data.startRetrospective
  const seriesId = MeetingSeriesId.split(meeting.meetingSeries.id)
  const seriesTemplateId = async () =>
    (
      await getKysely()
        .selectFrom('MeetingSeries')
        .select('templateId')
        .where('id', '=', seriesId)
        .executeTakeFirstOrThrow()
    ).templateId
  expect(await seriesTemplateId()).not.toBe('safariPremortemTemplate')
  const settingsId = await getMeetingSettingsId(auth, owner.teamId, 'retrospective')

  const switched = await sendPublic({
    query: SWITCH_MEETING_TEMPLATE,
    variables: {settingsId, meetingId: meeting.id, templateId: 'safariPremortemTemplate'},
    ...auth
  })
  expect(switched.errors).toBeUndefined()
  expect(await seriesTemplateId()).toBe('safariPremortemTemplate')

  const ended = await sendPublic({query: END_RETRO, variables: {meetingId: meeting.id}, ...auth})
  expect(ended.errors).toBeUndefined()
  const next = await sendPublic({
    query: START_SERIES_NOW,
    variables: {meetingSeriesId: meeting.meetingSeries.id},
    ...auth
  })
  expect(next.errors).toBeUndefined()
  expect(next.data.startMeetingSeriesNow.meeting.templateId).toBe('safariPremortemTemplate')
})
