import {Extractor} from 'samlify'
import isSAMLResponseForConnection from '../isSAMLResponseForConnection'

jest.mock('../../appOrigin', () => ({__esModule: true, default: 'https://app.example.com'}))

const ACS_URL = 'https://app.example.com/saml/acme'
const ENTITY_ID = 'https://app.example.com/saml-metadata/acme'
const OTHER_ACS_URL = 'https://other.example.net/saml/acs'
const OTHER_ENTITY_ID = 'https://other.example.net/metadata'

beforeEach(() => {
  process.env.HOST = 'app.example.com'
  delete process.env.SAML_ISSUER
})

// each recipient makes one confirmation, and null leaves out its Recipient; each audience list makes one AudienceRestriction
const isForAcme = (recipients: (string | null)[], ...audienceRestrictions: string[][]) => {
  const confirmations = recipients.map((recipient) => {
    const recipientAttribute = recipient === null ? '' : ` Recipient="${recipient}"`
    return `<SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer">
      <SubjectConfirmationData NotOnOrAfter="2100-01-01T00:00:00Z"${recipientAttribute}/>
    </SubjectConfirmation>`
  })
  const assertion = `<Assertion xmlns="urn:oasis:names:tc:SAML:2.0:assertion">
    <Subject>${confirmations.join('')}</Subject>
    <Conditions>
      ${audienceRestrictions
        .map(
          (audiences) =>
            `<AudienceRestriction>${audiences.map((audience) => `<Audience>${audience}</Audience>`).join('')}</AudienceRestriction>`
        )
        .join('')}
    </Conditions>
  </Assertion>`
  const extract = Extractor.extract(assertion, Extractor.loginResponseFields(assertion))
  return isSAMLResponseForConnection(extract, 'acme')
}

test.each([
  ACS_URL,
  `${ACS_URL}?source=idp`,
  'https://app.example.com:8443/saml/acme',
  'http://app.example.com/saml/acme',
  'https://APP.Example.com/SAML/Acme'
])('accepts the Recipient %s, whatever the Audience is', (recipient) => {
  expect(isForAcme([recipient], [OTHER_ENTITY_ID])).toBe(true)
  expect(isForAcme([recipient], [])).toBe(true)
})

test.each([
  OTHER_ACS_URL,
  'https://app.example.com/saml/globex',
  'https://app.example.com/saml/acme-east',
  'https://app.example.com/saml',
  'https://app.example.com/redirect?to=/saml/acme',
  'https://other.example.net/saml/acme',
  'https://my-app.example.com/saml/acme',
  'https://app.example.com.example.net/saml/acme',
  'https://app.example.com@example.net/saml/acme',
  'app.example.com/saml/acme'
])('refuses the Recipient %s, even with our entity id as the Audience', (recipient) => {
  expect(isForAcme([recipient], [ENTITY_ID])).toBe(false)
})

test('without a Recipient, an Audience must be our exact entity id', () => {
  expect(isForAcme([null], [ENTITY_ID])).toBe(true)
  expect(isForAcme([''], [ENTITY_ID])).toBe(true)
  expect(isForAcme([null], [OTHER_ENTITY_ID, ENTITY_ID])).toBe(true)
  expect(isForAcme([null], [OTHER_ENTITY_ID])).toBe(false)
  expect(isForAcme([null], ['https://app.example.com/saml-metadata/globex'])).toBe(false)
  expect(isForAcme([null], [`${ENTITY_ID}/`])).toBe(false)
  expect(isForAcme([null], [])).toBe(false)
  expect(isForAcme([null])).toBe(false)
})

test('without a Recipient, every AudienceRestriction must list our entity id', () => {
  expect(isForAcme([null], [ENTITY_ID], [OTHER_ENTITY_ID, ENTITY_ID])).toBe(true)
  expect(isForAcme([null], [ENTITY_ID], [OTHER_ENTITY_ID])).toBe(false)
  expect(isForAcme([null], [OTHER_ENTITY_ID], [ENTITY_ID])).toBe(false)
})

test('every confirmation must pass on its own', () => {
  expect(isForAcme([ACS_URL, ACS_URL], [OTHER_ENTITY_ID])).toBe(true)
  expect(isForAcme([ACS_URL, null], [ENTITY_ID])).toBe(true)
  expect(isForAcme([ACS_URL, null], [OTHER_ENTITY_ID])).toBe(false)
  expect(isForAcme([ACS_URL, OTHER_ACS_URL], [ENTITY_ID])).toBe(false)
})

test('refuses a response without a confirmation', () => {
  expect(isForAcme([], [ENTITY_ID])).toBe(false)
})

test('with SAML_ISSUER set and no Recipient, the default entity id is refused', () => {
  process.env.SAML_ISSUER = 'https://sso.example.com'
  expect(isForAcme([null], [ENTITY_ID])).toBe(false)
  expect(isForAcme([null], ['https://sso.example.com'])).toBe(true)
})
