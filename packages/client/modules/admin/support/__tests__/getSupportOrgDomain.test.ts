import getSupportOrgDomain from '../getSupportOrgDomain'

test.each([
  [{activeDomain: 'acme.co', approvedDomains: ['acme.io']}, 'acme.co'],
  [{activeDomain: null, approvedDomains: ['acme.io', 'acme.dev']}, 'acme.io'],
  [{activeDomain: null, approvedDomains: []}, null]
])('the domain shown for %j is %j', (org, domain) => {
  expect(getSupportOrgDomain(org)).toBe(domain)
})
