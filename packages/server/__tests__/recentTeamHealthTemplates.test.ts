import {randomUUIDv7} from 'crypto'
import dayjs from 'dayjs'
import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import {toDateTime} from '../../client/shared/rruleUtil'
import AuthToken from '../database/types/AuthToken'
import getKysely from '../postgres/getKysely'
import encodeAuthToken from '../utils/encodeAuthToken'
import {processRecurrence, sendPublic, signUp} from './common'

// The JWT freezes the viewer's team ids at login, so a team these tests add by SQL is invisible to
// isTeamMember until the token is reissued. Mint one from the current rows.
const authTokenFor = async (userId: string) => {
  const teamMembers = await getKysely()
    .selectFrom('TeamMember')
    .select('teamId')
    .where('userId', '=', userId)
    .where('isNotRemoved', '=', true)
    .execute()
  return encodeAuthToken(new AuthToken({sub: userId, tms: teamMembers.map(({teamId}) => teamId)}))
}

const addTeam = async (orgId: string, userId: string) => {
  const pg = getKysely()
  const teamId = randomUUIDv7()
  await pg
    .insertInto('Team')
    .values({id: teamId, name: `Team ${teamId}`, orgId})
    .execute()
  await pg
    .insertInto('TeamMember')
    .values({id: TeamMemberId.join(teamId, userId), teamId, userId, isLead: true})
    .execute()
  return teamId
}

const send = async (userId: string, query: string, variables: Record<string, unknown>) => {
  const res = await sendPublic({query, variables, bearerToken: await authTokenFor(userId)})
  expect(res.errors).toBeUndefined()
  return res.data
}

const readRecentTemplateIds = async (userId: string, teamId: string) => {
  const data = await send(
    userId,
    `query RecentTeamHealthTemplates($teamId: ID!) {
      viewer {
        team(teamId: $teamId) {
          recentTeamHealthTemplates {
            id
          }
          organization {
            recentTeamHealthTemplates {
              id
            }
          }
        }
      }
    }`,
    {teamId}
  )
  const {recentTeamHealthTemplates, organization} = data.viewer.team
  const toIds = (templates: {id: string}[]) => templates.map(({id}) => id)
  return {
    team: toIds(recentTeamHealthTemplates),
    org: toIds(organization.recentTeamHealthTemplates)
  }
}

const runCheck = async (userId: string, teamId: string, templateId: string) => {
  const data = await send(
    userId,
    `mutation StartCheck($teamIds: [ID!]!, $templateId: ID!) {
      startTeamHealth(teamIds: $teamIds, templateId: $templateId) {
        meetings {
          id
        }
      }
    }`,
    {teamIds: [teamId], templateId}
  )
  const [{id: meetingId}] = data.startTeamHealth.meetings
  await send(
    userId,
    `mutation EndCheck($meetingId: ID!) {
      endTeamHealth(meetingId: $meetingId) {
        __typename
      }
    }`,
    {meetingId}
  )
}

test('A team’s own checks come first, the latest first, then those its organization ran', async () => {
  const {userId, teamId, orgId} = await signUp()
  const otherTeamId = await addTeam(orgId, userId)
  expect(await readRecentTemplateIds(userId, teamId)).toEqual({team: [], org: []})

  await runCheck(userId, teamId, 'googleProjectAristotleTemplate')
  await runCheck(userId, teamId, 'gallupQ12Template')
  await runCheck(userId, otherTeamId, 'spotifySquadHealthCheckTemplate')

  expect(await readRecentTemplateIds(userId, teamId)).toEqual({
    team: ['gallupQ12Template', 'googleProjectAristotleTemplate'],
    org: ['spotifySquadHealthCheckTemplate', 'gallupQ12Template', 'googleProjectAristotleTemplate']
  })
})

test('Another team’s own template is on its organization’s list until it’s deleted', async () => {
  const {userId, teamId, orgId} = await signUp()
  const otherTeamId = await addTeam(orgId, userId)
  const data = await send(
    userId,
    `mutation AddTemplate($teamId: ID!) {
      addTeamHealthTemplate(teamId: $teamId, parentTemplateId: "gallupQ12Template") {
        teamHealthTemplate {
          id
        }
      }
    }`,
    {teamId: otherTeamId}
  )
  const templateId = data.addTeamHealthTemplate.teamHealthTemplate.id as string
  await runCheck(userId, otherTeamId, templateId)
  expect(await readRecentTemplateIds(userId, teamId)).toEqual({team: [], org: [templateId]})

  await getKysely()
    .updateTable('MeetingTemplate')
    .set({isActive: false})
    .where('id', '=', templateId)
    .execute()
  expect(await readRecentTemplateIds(userId, otherTeamId)).toEqual({team: [], org: []})
})

test('A recurring check counts as its team running the template', async () => {
  const {userId, teamId, orgId} = await signUp()
  const otherTeamId = await addTeam(orgId, userId)
  const pg = getKysely()
  await pg
    .updateTable('MeetingSettings')
    .set({selectedTemplateId: 'hackmanTeamDiagnosticTemplate'})
    .where('teamId', '=', teamId)
    .where('meetingType', '=', 'teamHealth')
    .execute()
  // a daily series created before its first occurrence, 5 minutes ago, so recurrence starts that one
  const firstOccurrence = dayjs().utc().subtract(5, 'minute').startOf('minute')
  const {id: meetingSeriesId} = await pg
    .insertInto('MeetingSeries')
    .values({
      meetingType: 'teamHealth',
      title: 'Daily Health',
      recurrenceRule: `DTSTART:${toDateTime(firstOccurrence, 'UTC')}
RRULE:FREQ=DAILY;INTERVAL=1`,
      duration: 24 * 60,
      teamId,
      facilitatorId: userId,
      createdAt: firstOccurrence.subtract(1, 'minute').toDate()
    })
    .returning('id')
    .executeTakeFirstOrThrow()

  const res = await processRecurrence()
  expect(res.errors).toBeUndefined()
  const checks = await pg
    .selectFrom('NewMeeting')
    .select('templateId')
    .where('meetingSeriesId', '=', meetingSeriesId)
    .execute()
  expect(checks).toEqual([{templateId: 'hackmanTeamDiagnosticTemplate'}])
  expect(await readRecentTemplateIds(userId, otherTeamId)).toEqual({
    team: [],
    org: ['hackmanTeamDiagnosticTemplate']
  })
}, 15000)
