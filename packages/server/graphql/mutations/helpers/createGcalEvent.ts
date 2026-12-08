import makeAppURL from 'parabol-client/utils/makeAppURL'
import type {RRuleSet} from 'rrule-rust'
import appOrigin from '../../../appOrigin'
import generateUID from '../../../generateUID'
import makeGcalCalendar from '../../../integrations/gcal/makeGcalCalendar'
import {Logger} from '../../../utils/Logger'
import {buildMeetingSeriesSlug} from '../../../utils/meetingSeriesSlug'
import type {DataLoaderWorker} from '../../graphql'
import type {CreateGcalEventInput} from '../../public/resolverTypes'

const emailRemindMinsBeforeMeeting = 24 * 60
const popupRemindMinsBeforeMeeting = 10

const buildSeriesEventDescription = (meetingSeriesId: number, name: string) => {
  const meetingUrl = makeAppURL(
    appOrigin,
    `meeting-series/${buildMeetingSeriesSlug(meetingSeriesId, name)}`
  )
  return `Here's the link to your Parabol meeting: ${meetingUrl}

`
}

const convertRruleToGcal = (rrule: RRuleSet | null | undefined) => {
  if (!rrule) {
    return []
  }
  const {rrules} = rrule
  const [firstRRule] = rrules
  if (!firstRRule) return []
  return [firstRRule.toString()]
  // Google does not allow for all fields in rrule. For example DTSTART and DTEND are not allowed.
  // It also has trouble with BYHOUR, BYMINUTE, and BYSECOND. It's best to stick to fields known to work.
  // Also strip TZID as google wants the UNTIL field in Z, but rrule only uses that if no TZID is present.
}

type Input = {
  name: string
  gcalInput?: CreateGcalEventInput | null
  meetingId: string | null
  meetingSeriesId?: number | null
  viewerId: string
  teamId: string
  rrule?: RRuleSet | null
  dataLoader: DataLoaderWorker
}

const logGcalFailure = (error: Error, userId: string) => {
  Logger.warn(error, {userId})
  return {error: {message: error.message}}
}

const createGcalEvent = async (
  input: Input
): Promise<{gcalSeriesId?: string; error?: {message: string}}> => {
  const {name, gcalInput, meetingId, meetingSeriesId, viewerId, dataLoader, teamId, rrule} = input
  if (!gcalInput) {
    return {}
  }

  const {startTimestamp, endTimestamp, timeZone, invitees, videoType} = gcalInput

  const gcalAuth = await dataLoader
    .get('freshAuth')
    .load({service: 'gcal', teamId, userId: viewerId})
  if (!gcalAuth) {
    return logGcalFailure(new Error('Could not retrieve Google Calendar auth'), viewerId)
  }
  const startDateTime = new Date(startTimestamp * 1000).toISOString()
  const endDateTime = new Date(endTimestamp * 1000).toISOString()
  const calendar = makeGcalCalendar(gcalAuth)
  const attendeesWithEmailObjects = invitees?.map((email) => ({email}))
  const description = meetingSeriesId
    ? buildSeriesEventDescription(meetingSeriesId, name)
    : `Here's the link to your Parabol meeting: ${
        meetingId ? makeAppURL(appOrigin, `meet/${meetingId}`) : makeAppURL(appOrigin, 'meetings')
      }

`

  // requestId is a Google Meet dedupe key; any unique value works when no meeting exists yet
  const conferenceData =
    videoType === 'meet'
      ? {
          createRequest: {
            requestId: meetingId ?? generateUID(),
            conferenceSolutionKey: {
              type: 'hangoutsMeet'
            }
          }
        }
      : undefined
  const recurrence = convertRruleToGcal(rrule)

  const eventInput = {
    summary: name,
    description,
    start: {
      dateTime: startDateTime,
      timeZone
    },
    end: {
      dateTime: endDateTime,
      timeZone
    },
    recurrence,
    attendees: attendeesWithEmailObjects,
    reminders: {
      useDefault: false,
      overrides: [
        {method: 'email', minutes: emailRemindMinsBeforeMeeting},
        {method: 'popup', minutes: popupRemindMinsBeforeMeeting}
      ]
    },
    conferenceData
  }

  try {
    const event = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: eventInput,
      conferenceDataVersion: 1
    })
    return {gcalSeriesId: event.data.id ?? undefined}
  } catch (err) {
    const error = err instanceof Error ? err : new Error('Unable to create event in gcal')
    return logGcalFailure(error, viewerId)
  }
}

export type UpdateGcalSeriesInput = {
  gcalSeriesId: string
  name?: string
  meetingSeriesId?: number
  rrule?: RRuleSet | null
  userId: string
  teamId: string
  dataLoader: DataLoaderWorker
}
export const updateGcalSeries = async (input: UpdateGcalSeriesInput) => {
  const {gcalSeriesId, name, meetingSeriesId, rrule, userId, teamId, dataLoader} = input

  const gcalAuth = await dataLoader.get('freshAuth').load({service: 'gcal', teamId, userId})
  if (!gcalAuth) {
    return logGcalFailure(new Error('Could not retrieve Google Calendar auth'), userId)
  }
  const calendar = makeGcalCalendar(gcalAuth)
  const recurrence = rrule === undefined ? undefined : convertRruleToGcal(rrule)

  const description =
    name && meetingSeriesId !== undefined
      ? buildSeriesEventDescription(meetingSeriesId, name)
      : undefined

  try {
    const event = await calendar.events.patch({
      calendarId: 'primary',
      eventId: gcalSeriesId,
      requestBody: {
        recurrence,
        summary: name,
        description
      },
      conferenceDataVersion: 1
    })
    return {gcalSeriesId: event.data.id ?? undefined}
  } catch (err) {
    const error = err instanceof Error ? err : new Error('Unable to create event in gcal')
    return logGcalFailure(error, userId)
  }
}

export default createGcalEvent
