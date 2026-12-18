import samlCertExpirationEmailCreator from '../samlCertExpirationEmailCreator'

const props = {
  orgId: 'org123',
  orgName: 'Acme Corp',
  samlId: 'acme',
  domains: ['acme.com', 'acme.co.uk'],
  expiresAt: new Date('2027-01-15T02:00:00.000Z')
}

test('names the org, the connection and the UTC expiration date', () => {
  const {subject, body} = samlCertExpirationEmailCreator(props)
  expect(subject).toBe(
    'Your identity provider’s certificate for Acme Corp expires on January 15, 2027'
  )
  expect(body).toContain('Organization: Acme Corp\nSSO connection: acme (@acme.com, @acme.co.uk)')
})

test('escapes an org name that looks like markup', () => {
  const {html} = samlCertExpirationEmailCreator({...props, orgName: 'A&B </span><b>x</b>'})
  expect(html).not.toContain('<b>x</b>')
  expect(html).toContain('A&amp;B &lt;/span&gt;&lt;b&gt;x&lt;/b&gt;')
})
