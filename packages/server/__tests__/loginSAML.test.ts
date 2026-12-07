import base64url from 'base64url'
import {randomUUID} from 'crypto'
import faker from 'faker'
import ms from 'ms'
import * as samlify from 'samlify'
import type {RequestInfo} from 'samlify/types/src/types'
import getKysely from '../postgres/getKysely'
import getRedis from '../utils/getRedis'
import getSAMLEntityId from '../utils/getSAMLEntityId'
import {createSAMLMetadataChangeRequest} from '../utils/samlMetadataChangeRequest'
import {samlXMLValidator} from '../utils/samlXMLValidator'
import {
  createRemovedUser,
  getTestDomain,
  getTestEmail,
  HOST,
  PROTOCOL,
  sendIntranet
} from './common'

// Test-only RSA key pair (self-signed cert valid for 100 years, no real security value)
const TEST_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQCiq6o+TKgQFAvR
VH45z/rwFhy6EdKOAhTPU13RsaLq8iEsFxlrPLGOHH/NTRwMQftdTK9ZzXkUhPGO
opVCITPEG+1vdZGeJxwLNWBMfMc/kD5BUfwY48/nXnWykB2iGb2NuOBl86gBSmWV
nnnYJODrYyNMgGRK8OxfqlMs/QiMrTfLaay+K/ego3MOd5s4dQ1DjmqtUTcHMDxr
SUQsWPcejzqOKr6XqezphS2miL+xRaKnsF8wYI7Z/AKN9WSdFs+V97gesYx7rqZK
pSVAPNoB6/tGpW9TSiwbmiVr12wHSRPmz/99Bo4jLt0g3rzDSwflqCXCx4fMUnNr
YFc6naUFAgMBAAECggEADjlJdRIZ3fIKyH6FXQPBEu40C9cUHKO08x38haHtN3L9
kI/igpx3gBAg4rA75Bx+4L0cVhNf43nub0TrHTGvB5ZTkBvtJDGSQ66ioX2FpJq1
vttu2jRNURNS4k60sKBkkThZssB378j0Ef2d9NbgreRoyT8uxdjEKmdHx5bGgRpe
priZP17nS9uKz8lL81DFKWsC3xOeAnUnfckp9XYs+zu1xbVcAEbsfsarxw9g/nmb
PUtOxwlZoTqUCre0LBzDXyBCMI33UwiU/LeGiBEtsZm+tJab/n3SBJRTtnKiXkAC
cM2rtZshoMQSXMU6XQpyFbj8FsAfTHjbRccg6nwKoQKBgQDN1NmxaYCBZUm9GNGH
RIVQFNOqVSqEHOIp7NH51vNDvanrIBr/FLe75PwKRaand+OZY7jQsTs8GceAtLXL
/Rp8bAQUVVyNbPo8fYo7r8vBdi1E4W7b9LdcmEQvnRwowgfmCiHqZQUHlvRWv+fw
WlyvcOCQFS7e6fd6sI4hFdDUdQKBgQDKUbq2jsK08P/A7zu5A/bdijZqkVsTDHkB
aL9y9VJK78CQ+B5HpakYCVSlDfZw3MVV0UnollNUSds87Uu1InqjoBWTzUGdEROc
bMn/fqFPGg3nixq33Ortmtz41UK4YvfACo3wfnidLeobe5XUSF9uIzQD2qmFix+5
VRrGRuM8UQKBgHKsQxw0SwPMCmjvisxxwFP9Rm9/Q1CXRulUpycqOh1jbWcxW9kB
Edv8lu6iH1bt1D+A71ZVZ0r0kdGC3EXpnPf0tdEePZINRNyulHTsW/hMfqwBbGHe
1Mkhi9t7DFUoxH3E52BPJ54y2634/J9LuJeFq5aaNqK6dsZD1utX3CCBAoGAeA6r
x61LqWfhvLG6NP4/PhPIWtDKxLEAFW/9O9CL9t/y25QBE+8gOp0+13tDpJG9oEFD
pHugE0KIkM0XwfMl53cVltGUgAokIw0DiVOxkWkamy4WusijuD/PpPGYWCaScilR
NUc3d75JT+m0bXZM+uR091yIgDCgsK/p5YMnUSECgYBBr3T2VdOCb0ItCePs4VJj
Mt6aXmJORyWTCfjzqdDKT//PH/7Q0zeBGUGXZxtR8ydIAwxu4hC2gWJhbDcfjQ1D
OwIJqVR76iMNitz1lerViRdbPFHUpKYCWnd1HXLoo0Baz5PA9SCmXf/9qQj5AQHd
8LTc47+kYGiFLoKMa+mbgA==
-----END PRIVATE KEY-----`

// Certificate body without PEM headers (base64 DER), valid until 2126
const TEST_CERT_BODY =
  'MIIDcTCCAlmgAwIBAgIUZcc/FbjGK0g9OtHpz7joaCZi590wDQYJKoZIhvcNAQEL' +
  'BQAwRzELMAkGA1UEBhMCVVMxCzAJBgNVBAgMAkNBMRAwDgYDVQQKDAdUZXN0IENv' +
  'MRkwFwYDVQQDDBB0ZXN0LmV4YW1wbGUuY29tMCAXDTI2MDIyNDE0MTgwM1oYDzIx' +
  'MjYwMTMxMTQxODAzWjBHMQswCQYDVQQGEwJVUzELMAkGA1UECAwCQ0ExEDAOBgNV' +
  'BAoMB1Rlc3QgQ28xGTAXBgNVBAMMEHRlc3QuZXhhbXBsZS5jb20wggEiMA0GCSqG' +
  'SIb3DQEBAQUAA4IBDwAwggEKAoIBAQCiq6o+TKgQFAvRVH45z/rwFhy6EdKOAhTP' +
  'U13RsaLq8iEsFxlrPLGOHH/NTRwMQftdTK9ZzXkUhPGOopVCITPEG+1vdZGeJxwL' +
  'NWBMfMc/kD5BUfwY48/nXnWykB2iGb2NuOBl86gBSmWVnnnYJODrYyNMgGRK8Oxf' +
  'qlMs/QiMrTfLaay+K/ego3MOd5s4dQ1DjmqtUTcHMDxrSUQsWPcejzqOKr6Xqezp' +
  'hS2miL+xRaKnsF8wYI7Z/AKN9WSdFs+V97gesYx7rqZKpSVAPNoB6/tGpW9TSiwb' +
  'miVr12wHSRPmz/99Bo4jLt0g3rzDSwflqCXCx4fMUnNrYFc6naUFAgMBAAGjUzBR' +
  'MB0GA1UdDgQWBBSD6zML1wCzONVM+eZoimgv3Z+/hjAfBgNVHSMEGDAWgBSD6zML' +
  '1wCzONVM+eZoimgv3Z+/hjAPBgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3DQEBCwUA' +
  'A4IBAQAcAhABnN/gk1yz+0nsz7mSaxTHzFpVnWLL31r6S20sKei658dyb1TQaMU5' +
  'XLGdSbEn0DAuttNpBUsvoLqfsJ9q/6TClums7qE3uslTOeQ7dCv9/uBz24DRvv9V' +
  'PzODzZNOWvIfZ4SQgFIPXA6sh9/o3RMmtd0EWTP06CQsK1Gsjjy25nHNXQXSerb6' +
  'zV7nYc8St0ugugF+C/sUmWjHGWCzmAZN6zU+0kbUolVv4CedCdE/SaUDGfzmrR9g' +
  'S6n0/f+ugfxl5Raj4r0iItfRQ8ejUDPJD27JEl29dv79TI5l66UKsG+0fXyhDeNO' +
  '/DZm+gLCReSuCNzPAYXXA622bf5b'

const IDP_ENTITY_ID = 'https://idp.example.com/metadata'

const buildIdpMetadata = (certBody: string) => `<?xml version="1.0" encoding="UTF-8"?>
<EntityDescriptor entityID="${IDP_ENTITY_ID}" xmlns="urn:oasis:names:tc:SAML:2.0:metadata">
  <IDPSSODescriptor WantAuthnRequestsSigned="false" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <KeyDescriptor use="signing">
      <KeyInfo xmlns="http://www.w3.org/2000/09/xmldsig#">
        <X509Data>
          <X509Certificate>${certBody}</X509Certificate>
        </X509Data>
      </KeyInfo>
    </KeyDescriptor>
    <NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</NameIDFormat>
    <SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://idp.example.com/sso/saml"/>
  </IDPSSODescriptor>
</EntityDescriptor>`

const DOMAIN = 'example.com'
const TEST_EMAIL = `test@${DOMAIN}`

const createSAMLRecord = async (idpMetadata: string, domain = DOMAIN) => {
  const companyName = `${faker.company.companyName()} ${Date.now()}`
  const samlName = faker.helpers.slugify(companyName).toLowerCase()
  const orgId = `${samlName}-orgId`

  const verifyDomain = await sendIntranet({
    query: `
      mutation VerifyDomain($slug: ID!, $addDomains: [ID!], $orgId: ID!) {
        verifyDomain(slug: $slug, addDomains: $addDomains, orgId: $orgId) {
          saml {
            id
          }
        }
      }
    `,
    variables: {
      slug: samlName,
      addDomains: [domain],
      orgId
    }
  })

  expect(verifyDomain).toMatchObject({
    data: {
      verifyDomain: {
        saml: {
          id: samlName
        }
      }
    }
  })

  // Store metadata directly in DB so loginSAML uses it without fetching from a URL
  // Clear orgId so loginSAML doesn't try to add user to a non-existent org
  await getKysely()
    .updateTable('SAML')
    .set({metadata: idpMetadata, metadataURL: null, orgId: null})
    .where('id', '=', samlName)
    .execute()
  return samlName
}

interface SignedResponseOptions {
  email?: string
  recipient?: string
  audience?: string
  confirmationExpiresAt?: Date
  inResponseTo?: string
}

// Build a signed SAML response dynamically with fresh timestamps
const buildSignedResponse = async (
  idpMetadata: string,
  samlName: string,
  options: SignedResponseOptions = {}
) => {
  const fiveMinutesLater = new Date(Date.now() + ms('5m'))
  const {
    email = TEST_EMAIL,
    recipient = `${PROTOCOL}://${HOST}/saml/${samlName}`,
    audience = getSAMLEntityId(samlName),
    confirmationExpiresAt = fiveMinutesLater,
    inResponseTo
  } = options
  samlify.setSchemaValidator(samlXMLValidator)
  const idp = samlify.IdentityProvider({
    metadata: idpMetadata,
    privateKey: TEST_PRIVATE_KEY,
    loginResponseTemplate: {
      context: samlify.SamlLib.defaultLoginResponseTemplate.context,
      attributes: [
        {
          name: 'email',
          nameFormat: 'urn:oasis:names:tc:SAML:2.0:attrname-format:basic',
          valueTag: 'email',
          valueXsiType: 'xs:string'
        }
      ]
    }
  })
  const sp = samlify.ServiceProvider({})

  const now = new Date().toISOString()
  const id = `_${randomUUID()}`
  const {context: samlResponseBase64} = await idp.createLoginResponse(
    sp,
    {} as unknown as RequestInfo,
    'post',
    {email},
    (template: string) => ({
      id,
      context: samlify.SamlLib.replaceTagsByValue(template, {
        ID: id,
        AssertionID: `_${randomUUID()}`,
        Destination: recipient,
        Audience: audience,
        SubjectRecipient: recipient,
        Issuer: IDP_ENTITY_ID,
        IssueInstant: now,
        StatusCode: 'urn:oasis:names:tc:SAML:2.0:status:Success',
        ConditionsNotBefore: now,
        ConditionsNotOnOrAfter: fiveMinutesLater.toISOString(),
        SubjectConfirmationDataNotOnOrAfter: confirmationExpiresAt.toISOString(),
        NameIDFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
        NameID: email,
        InResponseTo: inResponseTo,
        AuthnStatement: '',
        attrEmail: email
      })
    })
  )

  // samlify returns standard base64; convert to base64url to avoid URL encoding issues
  return Buffer.from(samlResponseBase64, 'base64').toString('base64url')
}

const loginSAML = (samlName: string, samlResponse: string, relayState: object) => {
  const encodedRelayState = base64url.encode(JSON.stringify(relayState))
  return sendIntranet({
    query: `
      mutation loginSAML($queryString: String!, $samlName: ID!) {
        loginSAML(queryString: $queryString, samlName: $samlName) {
          authToken
        }
      }
    `,
    variables: {
      queryString: `SAMLResponse=${samlResponse}&RelayState=${encodedRelayState}`,
      samlName
    }
  })
}

const ADDRESS_ERROR = {
  message:
    "This SSO response is for a different app or connection. Please check the ACS URL and Entity ID in your IdP's settings.",
  extensions: {code: 'FORBIDDEN'}
}

// Nothing answers here, so a failed fetch shows that the resolver got past the stored metadata
const UNREACHABLE_METADATA_URL = 'https://127.0.0.1/metadata'

describe('loginSAML', () => {
  const idpMetadata = buildIdpMetadata(TEST_CERT_BODY)
  let samlName: string

  beforeAll(async () => {
    samlName = await createSAMLRecord(idpMetadata)
  })

  afterAll(async () => {
    await getRedis().quit()
  })

  test('signs in with a response signed by the stored IdP', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName)
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(saml).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
  })

  test('signs in with a response to a request from Parabol', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName, {
      inResponseTo: `_${randomUUID()}`
    })
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(saml).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
  })

  test('signs in when the Recipient has http, a port, a query string and different case', async () => {
    const {hostname} = new URL(`${PROTOCOL}://${HOST}`)
    const samlResponse = await buildSignedResponse(idpMetadata, samlName, {
      recipient: `http://${hostname.toUpperCase()}:8443/SAML/${samlName.toUpperCase()}?source=idp`
    })
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(saml).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
  })

  test('signs in when only the Audience is different', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName, {audience: 'Parabol'})
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(saml).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
  })

  test('signs in a new user when the stored metadata starts with a byte order mark', async () => {
    const domain = getTestDomain()
    const markedSAMLName = await createSAMLRecord(`\uFEFF${idpMetadata}`, domain)
    const samlResponse = await buildSignedResponse(idpMetadata, markedSAMLName, {
      email: getTestEmail(domain)
    })
    const saml = await loginSAML(markedSAMLName, samlResponse, {})

    expect(saml).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
  })

  test('refuses the same response the second time', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName)
    const firstSAML = await loginSAML(samlName, samlResponse, {})
    const secondSAML = await loginSAML(samlName, samlResponse, {})

    expect(firstSAML).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
    expect(secondSAML.data).toBeNull()
    expect(secondSAML.errors).toMatchObject([
      {message: 'ERR_REPLAYED_ASSERTION', extensions: {code: 'BAD_USER_INPUT'}}
    ])
  })

  test('refuses an expired response', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName, {
      confirmationExpiresAt: new Date(Date.now() - ms('1m'))
    })
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(saml.data).toBeNull()
    expect(saml.errors).toMatchObject([
      {message: 'ERR_SUBJECT_UNCONFIRMED', extensions: {code: 'BAD_USER_INPUT'}}
    ])
  })

  test('refuses a response that changed after it was signed', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName)
    const changedXML = Buffer.from(samlResponse, 'base64url')
      .toString()
      .replaceAll(TEST_EMAIL, getTestEmail(DOMAIN))
    const changedResponse = Buffer.from(changedXML).toString('base64url')
    const saml = await loginSAML(samlName, changedResponse, {})

    expect(saml.data).toBeNull()
    expect(saml.errors).toMatchObject([
      {message: 'FAILED_TO_VERIFY_SIGNATURE', extensions: {code: 'BAD_USER_INPUT'}}
    ])
  })

  test('refuses a response for a different connection, without repeating its name', async () => {
    const otherSAMLName = await createSAMLRecord(idpMetadata, getTestDomain())
    const samlResponse = await buildSignedResponse(idpMetadata, otherSAMLName)
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(saml.data).toBeNull()
    expect(saml.errors).toMatchObject([ADDRESS_ERROR])
    expect(JSON.stringify(saml)).not.toContain(otherSAMLName)
  })

  test('a response refused by another connection still signs in at its own', async () => {
    const otherSAMLName = await createSAMLRecord(idpMetadata, getTestDomain())
    const samlResponse = await buildSignedResponse(idpMetadata, samlName)
    const otherSAML = await loginSAML(otherSAMLName, samlResponse, {})
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(otherSAML.errors).toMatchObject([ADDRESS_ERROR])
    expect(saml).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
  })

  test('refuses a response for a different app, without repeating its address or creating a user', async () => {
    const email = getTestEmail(DOMAIN)
    const samlResponse = await buildSignedResponse(idpMetadata, samlName, {
      email,
      recipient: 'https://other.example.net/saml/acs',
      audience: 'https://other.example.net/metadata'
    })
    const saml = await loginSAML(samlName, samlResponse, {})

    expect(saml.data).toBeNull()
    expect(saml.errors).toMatchObject([ADDRESS_ERROR])
    expect(JSON.stringify(saml)).not.toContain('other.example.net')
    const user = await getKysely()
      .selectFrom('User')
      .select('id')
      .where('email', '=', email)
      .executeTakeFirst()
    expect(user).toBeUndefined()
  })

  test('a metadata change skips stored metadata that cannot be read', async () => {
    const unreadableSAMLName = await createSAMLRecord('not metadata', getTestDomain())
    const metadataChangeId = await createSAMLMetadataChangeRequest({
      samlId: unreadableSAMLName,
      metadataURL: UNREACHABLE_METADATA_URL,
      requestedBy: 'local|admin'
    })
    const samlResponse = await buildSignedResponse(idpMetadata, unreadableSAMLName)
    const saml = await loginSAML(unreadableSAMLName, samlResponse, {metadataChangeId})

    expect(saml.data).toBeNull()
    expect(saml.errors).toMatchObject([
      {message: 'Metadata URL could not be fetched', extensions: {code: 'SERVICE_UNAVAILABLE'}}
    ])
  })

  test('ignores a metadataURL placed in the RelayState', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName)
    const saml = await loginSAML(samlName, samlResponse, {
      metadataURL: 'https://attacker.example/metadata'
    })

    expect(saml).toEqual({data: {loginSAML: {authToken: expect.anything()}}})
    const stored = await getKysely()
      .selectFrom('SAML')
      .select(['metadata', 'metadataURL'])
      .where('id', '=', samlName)
      .executeTakeFirstOrThrow()
    expect(stored).toEqual({metadata: idpMetadata, metadataURL: null})
  })

  test('rejects a metadata change request the server did not issue', async () => {
    const samlResponse = await buildSignedResponse(idpMetadata, samlName)
    const saml = await loginSAML(samlName, samlResponse, {
      metadataChangeId: 'not-issued-by-the-server'
    })

    expect(saml.data).toBeNull()
    expect(saml.errors?.[0]).toMatchObject({
      message: expect.stringContaining('expired'),
      extensions: {code: 'CONFLICT'}
    })
  })

  test('refuses an account that was removed', async () => {
    const email = getTestEmail(DOMAIN)
    const userId = await createRemovedUser(email)
    const samlResponse = await buildSignedResponse(idpMetadata, samlName, {email})
    const saml = await loginSAML(samlName, samlResponse, {})
    expect(saml).toMatchObject({
      data: null,
      errors: [{message: 'This account has been removed', extensions: {code: 'FORBIDDEN'}}]
    })
    const {persistentNameId} = await getKysely()
      .selectFrom('User')
      .select('persistentNameId')
      .where('id', '=', userId)
      .executeTakeFirstOrThrow()
    expect(persistentNameId).toBeNull()
  })
})
