import type {NotNull} from 'kysely'
import type {SearchResultEdgeSource} from '../../graphql/public/types/SearchResultEdge'
import {pagePrefixTerms, pagePrefixTsQuery, pageTitleTsv, RRF_K} from '../expressions'
import getKysely from '../getKysely'

export const getOrganizationsByKeyword = async ({query, first}: {query: string; first: number}) => {
  const domain = query.toLowerCase()
  const rows = await getKysely()
    .with(
      (cte) => cte('SearchTerms').materialized(),
      (qb) => qb.selectNoFrom(pagePrefixTsQuery(pagePrefixTerms(query, false), '&').as('terms'))
    )
    .with('ExactOrgIds', (qb) =>
      qb
        .selectFrom('Organization')
        .select('id')
        .where('id', '=', query)
        .union(qb.selectFrom('Organization').select('id').where('activeDomain', '=', domain))
        .union(
          qb
            .selectFrom('OrganizationApprovedDomain')
            .select('orgId as id')
            .where('domain', '=', domain)
            .where('removedAt', 'is', null)
        )
        .union(
          qb
            .selectFrom('SAMLDomain')
            .innerJoin('SAML', 'SAML.id', 'SAMLDomain.samlId')
            .select('SAML.orgId as id')
            .where('SAMLDomain.domain', '=', domain)
            .where('SAML.orgId', 'is not', null)
            .$narrowType<{id: NotNull}>()
        )
    )
    .selectFrom('Organization')
    .where((eb) =>
      eb.or([
        eb('Organization.id', 'in', eb.selectFrom('ExactOrgIds').select('id')),
        eb(
          pageTitleTsv(eb.ref('Organization.name')),
          '@@',
          eb.selectFrom('SearchTerms').select('terms')
        )
      ])
    )
    .select((eb) => [
      'Organization.id',
      eb.fn
        .coalesce(
          eb.fn<number>('ts_rank_cd', [
            pageTitleTsv(eb.ref('Organization.name')),
            eb.selectFrom('SearchTerms').select('terms'),
            eb.lit(0)
          ]),
          eb.lit(0)
        )
        .as('nameScore')
    ])
    .orderBy((eb) => eb('Organization.id', '=', query), 'desc')
    .orderBy('nameScore', 'desc')
    .orderBy((eb) => eb.fn('lower', ['Organization.name']))
    .orderBy('Organization.id')
    .limit(first + 1)
    .execute()
  const edges: SearchResultEdgeSource[] = rows.slice(0, first).map(({id, nameScore}, idx) => ({
    nodeTypeName: 'organization',
    nodeId: id,
    score: {
      keyword: nameScore,
      vector: 0,
      keywordRank: idx + 1,
      vectorRank: null,
      combined: 1 / (RRF_K + idx + 1)
    },
    snippets: []
  }))
  return {
    pageInfo: {
      hasNextPage: rows.length > first,
      hasPreviousPage: false,
      startCursor: null,
      endCursor: null
    },
    edges
  }
}
