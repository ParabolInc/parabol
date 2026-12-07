import getSAMLEntityId from '../getSAMLEntityId'

beforeEach(() => {
  process.env.HOST = 'app.example.com'
  delete process.env.SAML_ISSUER
})

test('each connection has its own entity id by default', () => {
  expect(getSAMLEntityId('acme')).toBe('https://app.example.com/saml-metadata/acme')
})

test('SAML_ISSUER replaces the default entity id', () => {
  process.env.SAML_ISSUER = 'https://sso.example.com'
  expect(getSAMLEntityId('acme')).toBe('https://sso.example.com')
})
