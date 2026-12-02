import getSignOnURL from '../getSignOnURL'

const metadata = `<?xml version="1.0" encoding="UTF-8"?>
<EntityDescriptor entityID="https://idp.example.com/metadata" xmlns="urn:oasis:names:tc:SAML:2.0:metadata">
  <IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://idp.example.com/sso/saml"/>
  </IDPSSODescriptor>
</EntityDescriptor>`

test('reads metadata that starts with a byte order mark', () => {
  expect(getSignOnURL(`\uFEFF${metadata}`, 'acme')).toMatch(
    /^https:\/\/idp\.example\.com\/sso\/saml\?SAMLRequest=/
  )
})

test.each(['not metadata', ' '])(
  'throws on %j instead of returning an error',
  (unreadableMetadata) => {
    expect(() => getSignOnURL(unreadableMetadata, 'acme')).toThrow()
  }
)
