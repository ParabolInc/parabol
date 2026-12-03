interface SupportOrgDomains {
  activeDomain?: string | null
  approvedDomains: readonly string[]
}

const getSupportOrgDomain = ({activeDomain, approvedDomains}: SupportOrgDomains) =>
  activeDomain ?? approvedDomains[0] ?? null

export default getSupportOrgDomain
