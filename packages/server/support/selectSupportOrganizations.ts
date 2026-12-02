import type {NotNull} from 'kysely'
import {containsPattern, startsWithPattern} from '../postgres/containsPattern'
import getKysely from '../postgres/getKysely'
import {selectOrganizations} from '../postgres/select'

export const SUPPORT_ORGANIZATION_NAME_MIN_LENGTH = 3
export const SUPPORT_ORGANIZATION_SEARCH_LIMIT = 20

export default function selectSupportOrganizations({
  search,
  first
}: {
  search: string
  first: number
}) {
  const pg = getKysely()
  const lowercaseSearch = search.toLowerCase()
  const orgIdsByIdOrDomain = pg
    .selectFrom('Organization')
    .select('id')
    .where('id', '=', search)
    .union(pg.selectFrom('Organization').select('id').where('activeDomain', '=', lowercaseSearch))
    .union(
      pg
        .selectFrom('OrganizationApprovedDomain')
        .select('orgId as id')
        .where('domain', '=', lowercaseSearch)
        .where('removedAt', 'is', null)
    )
    .union(
      pg
        .selectFrom('SAMLDomain')
        .innerJoin('SAML', 'SAML.id', 'SAMLDomain.samlId')
        .select('SAML.orgId as id')
        .where('SAMLDomain.domain', '=', lowercaseSearch)
        .where('SAML.orgId', 'is not', null)
        .$narrowType<{id: NotNull}>()
    )
  const matchingOrgIds =
    search.length >= SUPPORT_ORGANIZATION_NAME_MIN_LENGTH
      ? orgIdsByIdOrDomain.union(
          pg
            .selectFrom('Organization')
            .select('id')
            .where(({eb, fn}) =>
              eb(fn('lower', ['name']), 'like', containsPattern(lowercaseSearch))
            )
        )
      : orgIdsByIdOrDomain
  return selectOrganizations()
    .where('Organization.id', 'in', matchingOrgIds)
    .orderBy(({eb}) => eb('Organization.id', '=', search), 'desc')
    .orderBy(
      ({eb, fn}) =>
        eb(fn('lower', ['Organization.name']), 'like', startsWithPattern(lowercaseSearch)),
      'desc'
    )
    .orderBy(({fn}) => fn('lower', ['Organization.name']))
    .orderBy('Organization.id')
    .limit(first)
}
