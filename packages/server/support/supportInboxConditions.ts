import type {Expression, ExpressionBuilder, SqlBool} from 'kysely'
import {containsPattern} from '../postgres/containsPattern'
import {selectOrganizationDomains} from '../postgres/selectOrganizationDomains'
import {startsWithPattern} from '../postgres/startsWithPattern'
import type {DB} from '../postgres/types/pg'

export const SUPPORT_INBOX_SEARCH_LIMIT = 100

export const normalizeSupportInboxSearch = (search: string | null | undefined): string | null => {
  const term = (search ?? '').replaceAll('\u0000', '').trim().slice(0, SUPPORT_INBOX_SEARCH_LIMIT)
  return term || null
}

export const isWaitingOnStaff = (eb: ExpressionBuilder<DB, 'SupportThread'>): Expression<SqlBool> =>
  eb.fn.coalesce(
    eb
      .selectFrom('SupportMessage')
      .leftJoin('SupportThreadMember', (join) =>
        join
          .onRef('SupportThreadMember.threadId', '=', 'SupportMessage.threadId')
          .onRef('SupportThreadMember.userId', '=', 'SupportMessage.createdBy')
      )
      .select((messageEb) =>
        messageEb('SupportThreadMember.isStaff', 'is not', messageEb.lit(true)).as(
          'isWaitingOnStaff'
        )
      )
      .whereRef('SupportMessage.threadId', '=', 'SupportThread.id')
      .where('SupportMessage.isInternal', '=', false)
      .orderBy('SupportMessage.createdAt', 'desc')
      .orderBy('SupportMessage.id', 'desc')
      .limit(1),
    eb.lit(false)
  )

export const matchesSupportInboxSearch =
  (term: string) =>
  (eb: ExpressionBuilder<DB, 'SupportThread'>): Expression<SqlBool> => {
    const pattern = containsPattern(term)
    return eb.or([
      eb('SupportThread.subject', 'ilike', pattern),
      eb('SupportThread.orgId', '=', term),
      eb(
        eb
          .selectFrom('Organization')
          .select('Organization.name')
          .whereRef('Organization.id', '=', 'SupportThread.orgId'),
        'ilike',
        pattern
      ),
      eb.exists(
        eb
          .selectFrom(selectOrganizationDomains(eb).as('OrganizationDomain'))
          .select('OrganizationDomain.orgId')
          .whereRef('OrganizationDomain.orgId', '=', 'SupportThread.orgId')
          .where((domainEb) =>
            domainEb(
              domainEb.fn('lower', ['OrganizationDomain.domain']),
              'like',
              startsWithPattern(term.toLowerCase())
            )
          )
      ),
      eb.exists(
        eb
          .selectFrom('SupportThreadMember')
          .select(eb.lit(1).as('matchingMember'))
          .whereRef('SupportThreadMember.threadId', '=', 'SupportThread.id')
          .where((memberEb) =>
            memberEb
              .selectFrom('User')
              .select((userEb) =>
                userEb
                  .or([
                    userEb('User.email', 'ilike', pattern),
                    userEb('User.preferredName', 'ilike', pattern)
                  ])
                  .as('isMatchingUser')
              )
              .whereRef('User.id', '=', 'SupportThreadMember.userId')
              .$asScalar()
          )
      )
    ])
  }
