import DataLoader from 'dataloader'
import type {Selectable} from 'kysely'
import TeamMemberId from '../../client/shared/gqlIds/TeamMemberId'
import type {PageSectionEnum} from '../graphql/public/resolverTypes'
import {matchesAnyKey} from '../postgres/matchesAnyKey'
import {selectPageAccess, selectPageExports, selectPageUserSortOrder} from '../postgres/select'
import type {PageExport} from '../postgres/types'
import type {PageAccess, Pageroleenum} from '../postgres/types/pg'
import {higherPageRole, selectPageRoles} from './pageAccessByUserIdBatchFn'
import type RootDataLoader from './RootDataLoader'
import type {RegisterDependsOn} from './RootDataLoader'

export const pageAccessByPageId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('pages')
  return new DataLoader<number, Selectable<PageAccess>[], number>(
    async (pageIds) => {
      const res = await selectPageAccess()
        .where('pageId', 'in', pageIds)
        .unionAll((eb) =>
          eb.parens(
            eb
              .selectFrom('PageExternalAccess')
              .select(['pageId', eb.val('*').as('userId'), 'role'])
              .where('pageId', 'in', pageIds)
              .where('email', '=', '*')
          )
        )
        .execute()
      return pageIds.map((pageId) => {
        return res.filter((r) => r.pageId === pageId)
      })
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

// The role the user was granted and the page's public link role. pageAccessByPageIdUserId, pageGrantByPageIdUserId and
// PageAccess.public all read it, so a page's rule and its viewer and public roles share one statement. Clearing either
// of those two loaders alone just reloads the roles cached here, so clear this one too
export const pageRolesByPageIdUserId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('pages')
  return new DataLoader<
    {pageId: number; userId: string},
    {grantedRole: Pageroleenum | null; publicRole: Pageroleenum | null},
    string
  >(selectPageRoles, {
    ...parent.dataLoaderOptions,
    cacheKeyFn: (key) => `${key.pageId}:${key.userId}`
  })
}

// The higher of the role granted to the user and the page's public link role
export const pageAccessByPageIdUserId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('pages')
  return new DataLoader<{pageId: number; userId: string}, Pageroleenum | null, string>(
    async (keys) => {
      const pageRoles = await parent.get('pageRolesByPageIdUserId').loadMany(keys)
      return pageRoles.map((roles) =>
        roles instanceof Error ? roles : higherPageRole(roles.grantedRole, roles.publicRole)
      )
    },
    {
      ...parent.dataLoaderOptions,
      cacheKeyFn: (key) => `${key.pageId}:${key.userId}`
    }
  )
}

// The role granted to the user directly, through a team or org, or as a guest. Unlike pageAccessByPageIdUserId,
// it ignores the public link
export const pageGrantByPageIdUserId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('pages')
  return new DataLoader<{pageId: number; userId: string}, Pageroleenum | null, string>(
    async (keys) => {
      const pageRoles = await parent.get('pageRolesByPageIdUserId').loadMany(keys)
      return pageRoles.map((roles) => (roles instanceof Error ? roles : roles.grantedRole))
    },
    {
      ...parent.dataLoaderOptions,
      cacheKeyFn: (key) => `${key.pageId}:${key.userId}`
    }
  )
}

export const pageAccessByUserId = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('pages')
  return new DataLoader<string, Selectable<PageAccess>[], string>(
    async (userIds) => {
      const res = await selectPageAccess().where('userId', 'in', userIds).execute()
      return userIds.map((userId) => res.filter((r) => r.userId === userId))
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const pageExportsByPageId = (parent: RootDataLoader) => {
  return new DataLoader<number, PageExport[], number>(
    async (pageIds) => {
      const rows = await selectPageExports()
        .where('pageId', 'in', pageIds as number[])
        .orderBy('createdAt', 'desc')
        .execute()
      return pageIds.map((pageId) => rows.filter((row) => row.pageId === pageId).slice(0, 10))
    },
    {
      ...parent.dataLoaderOptions
    }
  )
}

export const pageUserSortOrder = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('pages')
  return new DataLoader<{pageId: number; userId: string}, string | null, string>(
    async (keys) => {
      const res = await selectPageUserSortOrder()
        .where((eb) => matchesAnyKey(eb, keys, {pageId: 'int4', userId: 'varchar'}))
        .execute()
      return keys.map((key) => {
        const rule = res.find(({pageId, userId}) => pageId === key.pageId && userId === key.userId)
        return rule?.sortOrder ?? null
      })
    },
    {
      ...parent.dataLoaderOptions,
      cacheKeyFn: (key) => `${key.pageId}:${key.userId}`
    }
  )
}

export const pageUserSection = (parent: RootDataLoader, dependsOn: RegisterDependsOn) => {
  dependsOn('pages')
  return new DataLoader<{pageId: number; userId: string}, PageSectionEnum, string>(
    async (keys) => {
      return Promise.all(
        keys.map(async (key) => {
          const {pageId, userId} = key
          // this determines what section the page should get put in for the viewer
          // it follows the same rules are the User.pages query
          const page = await parent.get('pages').loadNonNull(pageId)
          const {isPrivate, teamId, parentPageId} = page
          // If the page is private it's either a subpage of a private page, or its a top-level private page
          if (isPrivate) {
            return parentPageId ? 'page' : 'private'
          }
          // if it not private, has no team and no parent, it must be in shared
          if (!teamId && !parentPageId) return 'shared'
          // if it has a teamId, it's a top-level team page.
          // If the user has access to that team, it will be there, else shared
          if (teamId) {
            const teamMemberId = TeamMemberId.join(teamId, userId)
            const teamMember = await parent.get('teamMembers').load(teamMemberId)
            return teamMember?.isNotRemoved ? 'team' : 'shared'
          }
          // if the page has a parent, it will be a subpage unless it doesn't have access to that parent
          if (parentPageId) {
            const hasParentAccess = await parent
              .get('pageAccessByPageIdUserId')
              .load({pageId: parentPageId, userId})
            return hasParentAccess ? 'page' : 'shared'
          }
          // unreachable as teamId/parentPageId branches have already been exhausted
          return 'shared'
        })
      )
    },
    {
      ...parent.dataLoaderOptions,
      cacheKeyFn: (key) => `${key.pageId}:${key.userId}`
    }
  )
}
