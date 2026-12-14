import DataLoader from 'dataloader'
import {sql} from 'kysely'
import ms from 'ms'
import getKysely from '../postgres/getKysely'
import {hasEnoughAttendees} from '../postgres/teamActivityCriteria'
import type {Meetingtypeenum, Reportquestionratingenum} from '../postgres/types/pg'
import reportMeasures from '../reports/measures/reportMeasures'
import {isPokerImportTask, selectTasks} from '../reports/measures/taskExpressions'
import type {OrgStructure} from '../reports/orgStructure'
import type {ReportMeasureQuery, ReportMeasureResult} from '../reports/reportMeasureTypes'
import type RootDataLoader from './RootDataLoader'

const STARTER_TEAM_COUNT = 2
const STARTER_MEETING_WINDOW = ms('90d')

// One row per team, so a lateral join can read each team's index newest first and stop at the first row that counts
const selectReportTeams = (teamIds: string[]) =>
  sql<{id: string}>`unnest(${teamIds}::text[])`.as<'ReportTeam'>(
    sql`${sql.id('ReportTeam')}(${sql.id('id')})`
  )

// Every measure is its own statement, and a batch would hold each report back until the slowest one of them all returns
export const reportMeasureRows = (parent: RootDataLoader) => {
  return new DataLoader<ReportMeasureQuery, ReportMeasureResult, string>(
    async (queries) =>
      Promise.all(queries.map((query) => reportMeasures[query.measure](query, parent))),
    {
      ...parent.dataLoaderOptions,
      batch: false,
      cacheKeyFn: (query) => JSON.stringify(query)
    }
  )
}

// Starter counts its 2 largest teams that met in the last 90 days, topped up with its largest other teams
export const starterReportTeamIdsByOrgId = (parent: RootDataLoader) => {
  return new DataLoader<string, string[], string>(
    async (orgIds) => {
      const since = new Date(Date.now() - STARTER_MEETING_WINDOW)
      return Promise.all(
        orgIds.map(async (orgId) => {
          const teams = await getKysely()
            .selectFrom('Team')
            .select('Team.id')
            .where('Team.orgId', '=', orgId)
            .where('Team.isArchived', '=', false)
            .orderBy(
              ({exists, selectFrom}) =>
                exists(
                  selectFrom('NewMeeting as m')
                    .select(({lit}) => lit(1).as('met'))
                    .whereRef('m.teamId', '=', 'Team.id')
                    .where('m.createdAt', '>=', since)
                    .where(({ref}) => hasEnoughAttendees(ref('m.id')))
                ),
              'desc'
            )
            .orderBy(
              ({selectFrom}) =>
                selectFrom('TeamMember')
                  .select(({fn}) => fn.countAll().as('memberCount'))
                  .whereRef('TeamMember.teamId', '=', 'Team.id')
                  .where('TeamMember.isNotRemoved', '=', true),
              'desc'
            )
            .orderBy('Team.createdAt', 'asc')
            .orderBy('Team.id', 'asc')
            .limit(STARTER_TEAM_COUNT)
            .execute()
          return teams.map(({id}) => id)
        })
      )
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

// When the latest meeting of a type that 2 or more people joined started on any of the teams, whatever the period.
// Every pinned report asks for the same teams, so they share one lookup
export const latestMeetingAtByTeamIds = (parent: RootDataLoader) => {
  return new DataLoader<
    {teamIds: string[]; meetingType: Meetingtypeenum | null},
    Date | null,
    string
  >(
    async (keys) =>
      Promise.all(
        keys.map(async ({teamIds, meetingType}) => {
          if (teamIds.length === 0) return null
          const latest = await getKysely()
            .selectFrom(selectReportTeams(teamIds))
            .innerJoinLateral(
              (eb) =>
                eb
                  .selectFrom('NewMeeting as m')
                  .select('m.createdAt')
                  .whereRef('m.teamId', '=', 'ReportTeam.id')
                  .where((eb) =>
                    meetingType ? eb('m.meetingType', '=', meetingType) : eb.lit(true)
                  )
                  .where(({ref}) => hasEnoughAttendees(ref('m.id')))
                  .orderBy('m.createdAt', 'desc')
                  .limit(1)
                  .as('LatestMeeting'),
              (join) => join.onTrue()
            )
            .select(({fn}) => fn.max('LatestMeeting.createdAt').as('createdAt'))
            .executeTakeFirst()
          return latest?.createdAt ?? null
        })
      ),
    {...parent.dataLoaderOptions, cacheKeyFn: (key) => JSON.stringify(key)}
  )
}

// Leaves out the stories Sprint Poker brings in, which the task measures never count
export const latestTaskAtByTeamIds = (parent: RootDataLoader) => {
  return new DataLoader<string[], Date | null, string>(
    async (keys) =>
      Promise.all(
        keys.map(async (teamIds) => {
          if (teamIds.length === 0) return null
          const latest = await getKysely()
            .selectFrom(selectReportTeams(teamIds))
            .innerJoinLateral(
              () =>
                selectTasks()
                  .select('t.createdAt')
                  .where((eb) =>
                    eb.and([
                      eb('t.teamId', '=', sql.ref<string>('ReportTeam.id')),
                      eb.not(isPokerImportTask())
                    ])
                  )
                  .orderBy('t.createdAt', 'desc')
                  .limit(1)
                  .as('LatestTask'),
              (join) => join.onTrue()
            )
            .select(({fn}) => fn.max('LatestTask.createdAt').as('createdAt'))
            .executeTakeFirst()
          return latest?.createdAt ?? null
        })
      ),
    {...parent.dataLoaderOptions, cacheKeyFn: (key) => JSON.stringify(key)}
  )
}

export interface TeamHealthCheck {
  id: string
  teamId: string
  // when the check's results were revealed, which puts it on the calendar
  endedAt: Date
  templateId: string | null
  templateScope: string | null
  templateType: string | null
  templateName: string | null
}

// Each team's Team Health checks with revealed results, newest first
export const teamHealthChecksByTeamId = (parent: RootDataLoader) => {
  return new DataLoader<string, TeamHealthCheck[], string>(
    async (teamIds) => {
      const meetings = await getKysely()
        .selectFrom('NewMeeting as m')
        .leftJoin('MeetingTemplate as tpl', 'tpl.id', 'm.templateId')
        .select([
          'm.id',
          'm.teamId',
          'm.endedAt',
          'm.templateId',
          'tpl.scope as templateScope',
          'tpl.type as templateType',
          'tpl.name as templateName'
        ])
        .where('m.teamId', 'in', teamIds)
        .where('m.meetingType', '=', 'teamHealth')
        .where('m.endedAt', 'is not', null)
        .orderBy('m.endedAt', 'desc')
        .execute()
      return teamIds.map((teamId) =>
        meetings.flatMap(({endedAt, ...check}) =>
          check.teamId === teamId && endedAt ? [{...check, endedAt}] : []
        )
      )
    },
    {...parent.dataLoaderOptions}
  )
}

// Each org's org structure: its levels in order with their values, and where its teams sit
export const orgStructureByOrgId = (parent: RootDataLoader) => {
  return new DataLoader<string, OrgStructure, string>(
    async (orgIds) => {
      const pg = getKysely()
      const levels = await pg
        .selectFrom('OrgStructureLevel')
        .selectAll()
        .where('orgId', 'in', orgIds)
        .orderBy('sortOrder')
        .orderBy('id')
        .execute()
      const levelIds = levels.map(({id}) => id)
      const [values, placements] =
        levelIds.length === 0
          ? [[], []]
          : await Promise.all([
              pg
                .selectFrom('OrgStructureValue')
                .selectAll()
                .where('levelId', 'in', levelIds)
                .orderBy('sortOrder')
                .orderBy('id')
                .execute(),
              pg
                .selectFrom('OrgStructurePlacement')
                .selectAll()
                .where('levelId', 'in', levelIds)
                .execute()
            ])
      return orgIds.map((orgId) => {
        const orgLevels = levels
          .filter((level) => level.orgId === orgId)
          .map(({id, name}) => ({
            id,
            orgId,
            name,
            values: values
              .filter((value) => value.levelId === id)
              .map((value) => ({id: value.id, orgId, levelId: id, name: value.name}))
          }))
        const orgLevelIds = new Set(orgLevels.map(({id}) => id))
        return {
          levels: orgLevels,
          placements: placements
            .filter(({levelId}) => orgLevelIds.has(levelId))
            .map(({teamId, levelId, valueId}) => ({teamId, levelId, valueId}))
        }
      })
    },
    {...parent.dataLoaderOptions}
  )
}

// The latest rating each question got, or null when it was taken back or never given
export const reportQuestionRatings = (parent: RootDataLoader) => {
  return new DataLoader<number, Reportquestionratingenum | null, number>(
    async (reportQuestionIds) => {
      const ratings = await getKysely()
        .selectFrom('ReportQuestionRating')
        .distinctOn('reportQuestionId')
        .select(['reportQuestionId', 'rating'])
        .where('reportQuestionId', 'in', reportQuestionIds)
        .orderBy('reportQuestionId')
        .orderBy('createdAt', 'desc')
        .orderBy('id', 'desc')
        .execute()
      const ratingById = new Map(
        ratings.map(({reportQuestionId, rating}) => [reportQuestionId, rating])
      )
      return reportQuestionIds.map((id) => ratingById.get(id) ?? null)
    },
    {...parent.dataLoaderOptions}
  )
}
