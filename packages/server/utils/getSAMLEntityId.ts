const getSAMLEntityId = (samlId: string) =>
  process.env.SAML_ISSUER || `https://${process.env.HOST}/saml-metadata/${samlId}`

export default getSAMLEntityId
