import type {NotNull, SelectQueryBuilder} from 'kysely'
import type {DB} from './types/pg'

type OrganizationDomainQueryCreator = {
  selectFrom(from: 'Organization'): SelectQueryBuilder<DB, 'Organization', {}>
  selectFrom(
    from: 'OrganizationApprovedDomain'
  ): SelectQueryBuilder<DB, 'OrganizationApprovedDomain', {}>
  selectFrom(from: 'SAMLDomain'): SelectQueryBuilder<DB, 'SAMLDomain', {}>
}

export const selectOrganizationDomains = (qb: OrganizationDomainQueryCreator) =>
  qb
    .selectFrom('Organization')
    .select(['Organization.id as orgId', 'Organization.activeDomain as domain'])
    .where('Organization.activeDomain', 'is not', null)
    .$narrowType<{domain: NotNull}>()
    .union(
      qb
        .selectFrom('OrganizationApprovedDomain')
        .select(['OrganizationApprovedDomain.orgId', 'OrganizationApprovedDomain.domain'])
        .where('OrganizationApprovedDomain.removedAt', 'is', null)
    )
    .union(
      qb
        .selectFrom('SAMLDomain')
        .innerJoin('SAML', 'SAML.id', 'SAMLDomain.samlId')
        .select(['SAML.orgId', 'SAMLDomain.domain'])
        .where('SAML.orgId', 'is not', null)
        .$narrowType<{orgId: NotNull}>()
    )
