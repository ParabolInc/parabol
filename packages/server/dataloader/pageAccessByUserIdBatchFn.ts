import {PAGE_ROLES} from '../graphql/public/rules/hasPageAccess'
import {matchesAnyKey} from '../postgres/matchesAnyKey'
import {selectPageAccess} from '../postgres/select'
import type {Pageroleenum} from '../postgres/types/pg'

type PageUserKey = {pageId: number; userId: string}

// The role each user was granted on each page, and the page's public link role, read in one statement
export const selectPageRoles = async (keys: readonly PageUserKey[]) => {
  const pageIds = keys.map(({pageId}) => pageId)
  const rows = await selectPageAccess()
    .where((eb) => matchesAnyKey(eb, keys, {pageId: 'int4', userId: 'varchar'}))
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
  return keys.map(({pageId, userId}) => ({
    grantedRole: rows.find((row) => row.pageId === pageId && row.userId === userId)?.role ?? null,
    publicRole: rows.find((row) => row.pageId === pageId && row.userId === '*')?.role ?? null
  }))
}

export const higherPageRole = (role: Pageroleenum | null, otherRole: Pageroleenum | null) => {
  if (!role || !otherRole) return role ?? otherRole
  return PAGE_ROLES.indexOf(role) < PAGE_ROLES.indexOf(otherRole) ? role : otherRole
}

export const pageAccessByUserIdBatchFn = async (keys: readonly PageUserKey[]) =>
  (await selectPageRoles(keys)).map(({grantedRole, publicRole}) =>
    higherPageRole(grantedRole, publicRole)
  )
