import type {SearchResultEdgeSource} from '../../graphql/public/types/SearchResultEdge'
import {pagePrefixTerms, pagePrefixTsQuery, pageTitleTsv, RRF_K} from '../expressions'
import getKysely from '../getKysely'
import {selectOrganizationDomains} from '../selectOrganizationDomains'
import {startsWithPattern} from '../startsWithPattern'

export const getOrganizationsByKeyword = async ({query, first}: {query: string; first: number}) => {
  const domainQuery = query.toLowerCase()
  const rows = await getKysely()
    .with(
      (cte) => cte('MatchedDomains').materialized(),
      (qb) =>
        qb
          .selectFrom(selectOrganizationDomains(qb).as('OrganizationDomain'))
          .distinctOn('OrganizationDomain.orgId')
          .select((eb) => [
            'OrganizationDomain.orgId',
            'OrganizationDomain.domain',
            eb(eb.fn('lower', ['OrganizationDomain.domain']), '=', domainQuery).as('isExact')
          ])
          .where((eb) =>
            eb(
              eb.fn('lower', ['OrganizationDomain.domain']),
              'like',
              startsWithPattern(domainQuery)
            )
          )
          .orderBy('OrganizationDomain.orgId')
          .orderBy('isExact', 'desc')
          .orderBy((eb) => eb.fn('length', ['OrganizationDomain.domain']))
          .orderBy('OrganizationDomain.domain')
    )
    .with(
      (cte) => cte('SearchTerms').materialized(),
      (qb) => qb.selectNoFrom(pagePrefixTsQuery(pagePrefixTerms(query, false), '&').as('terms'))
    )
    .selectFrom('Organization')
    .leftJoin('MatchedDomains', 'MatchedDomains.orgId', 'Organization.id')
    .where((eb) =>
      eb.or([
        eb('Organization.id', '=', query),
        eb('MatchedDomains.domain', 'is not', null),
        eb(
          pageTitleTsv(eb.ref('Organization.name')),
          '@@',
          eb.selectFrom('SearchTerms').select('terms')
        )
      ])
    )
    .select((eb) => [
      'Organization.id',
      'MatchedDomains.domain as matchedDomain',
      eb
        .case()
        .when('Organization.id', '=', query)
        .then(0)
        .when('MatchedDomains.isExact', '=', true)
        .then(1)
        .when('MatchedDomains.domain', 'is not', null)
        .then(2)
        .else(3)
        .end()
        .as('tier'),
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
    .orderBy('tier')
    .orderBy('nameScore', 'desc')
    .orderBy((eb) => eb.fn('lower', ['Organization.name']))
    .orderBy('Organization.id')
    .limit(first + 1)
    .execute()
  const edges: SearchResultEdgeSource[] = rows
    .slice(0, first)
    .map(({id, matchedDomain, nameScore}, idx) => ({
      nodeTypeName: 'organization',
      nodeId: id,
      score: {
        keyword: nameScore,
        vector: 0,
        keywordRank: idx + 1,
        vectorRank: null,
        combined: 1 / (RRF_K + idx + 1)
      },
      snippets: matchedDomain ? [matchedDomain] : []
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
