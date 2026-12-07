import DataLoader from 'dataloader'
import type {Selectable} from 'kysely'
import TeamMemberId from '../../client/shared/gqlIds/TeamMemberId'
import getKysely from '../postgres/getKysely'
import {selectTeams} from '../postgres/select'
import type {Team} from '../postgres/types'
import type {TeamMeetingTemplate} from '../postgres/types/pg'
import NullableDataLoader from './NullableDataLoader'
import normalizeResults from './normalizeResults'
import type RootDataLoader from './RootDataLoader'
import type {RegisterDependsOn} from './RootDataLoader'

export const teamsWithUserSort = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('teams')
  return new NullableDataLoader<
    {teamId: string; userId: string},
    (Team & {sortOrder: string}) | null,
    string
  >(
    async (keys) => {
      const teamsLoader = parent.get('teams')
      const res = await selectTeams()
        .innerJoin('TeamMember', 'Team.id', 'TeamMember.teamId')
        .select(['sortOrder', 'userId', 'Team.id'])
        .where(({eb}) =>
          eb(
            'TeamMember.id',
            'in',
            keys.map(({teamId, userId}) => TeamMemberId.join(teamId, userId))
          )
        )
        .execute()
      res.forEach((row) => {
        teamsLoader.clear(row.id).prime(row.id, row)
      })
      return keys.map((key) => {
        const team = res.find(({id, userId}) => id === key.teamId && userId === key.userId)
        return team || null
      })
    },
    {
      ...parent.dataLoaderOptions,
      cacheKeyFn: (key) => `${key.teamId}:${key.userId}`
    }
  )
}

export const teamMeetingTemplateByTeamId = (parent: RootDataLoader) => {
  return new NullableDataLoader<string, Selectable<TeamMeetingTemplate>[], string>(
    async (teamIds) => {
      const pg = getKysely()
      const teamMeetingTemplates = await pg
        .selectFrom('TeamMeetingTemplate')
        .selectAll()
        .where('teamId', 'in', teamIds)
        .execute()
      return teamIds.map((teamId) => {
        return teamMeetingTemplates.filter((template) => template.teamId === teamId)
      })
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const teamStatsByOrgId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('teams')
  return new DataLoader<string, {id: string; createdAt: Date}[], string>(
    async (orgIds) => {
      const teamStatsByOrgId = await Promise.all(
        orgIds.map(async (orgId) => {
          const teams = await parent.get('teamsByOrgIds').load(orgId)
          return teams.map((team) => ({
            id: `ts:${team.createdAt.getTime()}`,
            createdAt: team.createdAt
          }))
        })
      )
      return teamStatsByOrgId
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

// When each team last met: the end of its latest meeting, or the start of one still running.
// One aggregate per batch, because loading every meeting a team ever held to find that date took seconds for large orgs
export const lastMetAtByTeamId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('newMeetings')
  return new DataLoader<string, Date | null, string>(
    async (teamIds) => {
      const lastMetAts = await getKysely()
        .selectFrom('NewMeeting')
        .select(({fn}) => ['teamId', fn.max(fn.coalesce('endedAt', 'createdAt')).as('lastMetAt')])
        .where('teamId', 'in', teamIds)
        .groupBy('teamId')
        .execute()
      return normalizeResults(teamIds, lastMetAts, 'teamId').map((team) => team?.lastMetAt ?? null)
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}
