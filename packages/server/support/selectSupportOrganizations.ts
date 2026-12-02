import {type NotNull, sql} from 'kysely'
import {containsPattern, startsWithPattern} from '../postgres/containsPattern'
import getKysely from '../postgres/getKysely'
import {selectOrganizations} from '../postgres/select'

const SUPPORT_ORGANIZATION_NAME_MIN_LETTERS_OR_DIGITS = 3
export const SUPPORT_ORGANIZATION_SEARCH_LIMIT = 20

const countTrigramWordCharacters = (text: string) => text.match(/[\p{L}\p{Nd}]/gu)?.length ?? 0
const sqlLower = (text: string) => sql<string>`lower(${text})`

export default function selectSupportOrganizations({
  search,
  first
}: {
  search: string
  first: number
}) {
  const pg = getKysely()
  const orgIdsByIdOrDomain = pg
    .selectFrom('Organization')
    .select('id')
    .where('id', '=', search)
    .union(pg.selectFrom('Organization').select('id').where('activeDomain', '=', sqlLower(search)))
    .union(
      pg
        .selectFrom('OrganizationApprovedDomain')
        .select('orgId as id')
        .where('domain', '=', sqlLower(search))
        .where('removedAt', 'is', null)
    )
    .union(
      pg
        .selectFrom('SAMLDomain')
        .innerJoin('SAML', 'SAML.id', 'SAMLDomain.samlId')
        .select('SAML.orgId as id')
        .where('SAMLDomain.domain', '=', sqlLower(search))
        .where('SAML.orgId', 'is not', null)
        .$narrowType<{id: NotNull}>()
    )
  const matchingOrgIds =
    countTrigramWordCharacters(search) >= SUPPORT_ORGANIZATION_NAME_MIN_LETTERS_OR_DIGITS
      ? orgIdsByIdOrDomain.union(
          pg
            .selectFrom('Organization')
            .select('id')
            .where(({eb, fn}) =>
              eb(fn('lower', ['name']), 'like', sqlLower(containsPattern(search)))
            )
        )
      : orgIdsByIdOrDomain
  return selectOrganizations()
    .where('Organization.id', 'in', matchingOrgIds)
    .orderBy(({eb}) => eb('Organization.id', '=', search), 'desc')
    .orderBy(
      ({eb, fn}) =>
        eb(fn('lower', ['Organization.name']), 'like', sqlLower(startsWithPattern(search))),
      'desc'
    )
    .orderBy(({fn}) => fn('lower', ['Organization.name']))
    .orderBy('Organization.id')
    .limit(first)
}
