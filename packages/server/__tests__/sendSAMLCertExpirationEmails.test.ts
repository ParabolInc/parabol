import faker from 'faker'
import {
  buildIdPMetadata,
  CERT_BODY_EXPIRED_2020,
  CERT_BODY_EXPIRING_2126
} from '../graphql/private/mutations/helpers/__tests__/samlCertFixtures'
import getKysely from '../postgres/getKysely'
import {createOrgAdmin, getTestDomain, getTestEmail, sendIntranet} from './common'

const SEND_SAML_CERT_EXPIRATION_EMAILS = `
  mutation SendSAMLCertExpirationEmails($expiresBefore: DateTime!) {
    sendSAMLCertExpirationEmails(expiresBefore: $expiresBefore) {
      samls {
        id
      }
      emailCount
    }
  }
`

const createSAMLConnection = async (orgId: string, certBody: string) => {
  const samlId = faker.helpers.slugify(`${faker.company.companyName()} ${Date.now()}`).toLowerCase()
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
    variables: {slug: samlId, addDomains: [getTestDomain()], orgId}
  })
  expect(verifyDomain).toMatchObject({data: {verifyDomain: {saml: {id: samlId}}}})
  await getKysely()
    .updateTable('SAML')
    .set({metadata: buildIdPMetadata([{certBody, use: 'signing'}])})
    .where('id', '=', samlId)
    .execute()
  return samlId
}

const sendSAMLCertExpirationEmails = async (expiresBefore: string) => {
  const res = await sendIntranet({
    query: SEND_SAML_CERT_EXPIRATION_EMAILS,
    variables: {expiresBefore}
  })
  expect(res.errors).toBeUndefined()
  return res.data.sendSAMLCertExpirationEmails as {samls: {id: string}[]; emailCount: number}
}

describe('sendSAMLCertExpirationEmails', () => {
  let samlIdExpiring2126: string
  let samlIdExpired2020: string

  beforeAll(async () => {
    const {orgId} = await createOrgAdmin(getTestEmail(getTestDomain()))
    samlIdExpiring2126 = await createSAMLConnection(orgId, CERT_BODY_EXPIRING_2126)
    samlIdExpired2020 = await createSAMLConnection(orgId, CERT_BODY_EXPIRED_2020)
  })

  test('emails the org admins of a connection whose cert expires by expiresBefore', async () => {
    const {samls, emailCount} = await sendSAMLCertExpirationEmails('2126-01-02T00:00:00.000Z')
    expect(samls).toContainEqual({id: samlIdExpiring2126})
    expect(emailCount).toBeGreaterThan(0)
  })

  test('skips a cert that expires after expiresBefore or has already expired', async () => {
    const {samls} = await sendSAMLCertExpirationEmails('2125-12-31T00:00:00.000Z')
    expect(samls).not.toContainEqual({id: samlIdExpiring2126})
    expect(samls).not.toContainEqual({id: samlIdExpired2020})
  })
})
