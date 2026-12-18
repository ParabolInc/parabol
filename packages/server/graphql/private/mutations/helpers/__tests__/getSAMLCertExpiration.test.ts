import {getSAMLCertExpiration} from '../getSAMLCertExpiration'
import {buildIdPMetadata, CERT_BODY_EXPIRED_2020, CERT_BODY_EXPIRING_2126} from './samlCertFixtures'

const EXPIRED_2020 = new Date('2020-01-01T00:00:00.000Z')
const EXPIRING_2126 = new Date('2126-01-01T00:00:00.000Z')

test('reads when the signing cert expires', () => {
  const metadata = buildIdPMetadata([{certBody: CERT_BODY_EXPIRING_2126, use: 'signing'}])
  expect(getSAMLCertExpiration(metadata)).toEqual(EXPIRING_2126)
})

test('takes the latest signing cert, since an IdP rolling its cert over may sign with either', () => {
  const metadata = buildIdPMetadata([
    {certBody: CERT_BODY_EXPIRED_2020, use: 'signing'},
    {certBody: CERT_BODY_EXPIRING_2126, use: 'signing'}
  ])
  expect(getSAMLCertExpiration(metadata)).toEqual(EXPIRING_2126)
})

test('ignores a cert the IdP only encrypts with', () => {
  const metadata = buildIdPMetadata([
    {certBody: CERT_BODY_EXPIRED_2020, use: 'signing'},
    {certBody: CERT_BODY_EXPIRING_2126, use: 'encryption'}
  ])
  expect(getSAMLCertExpiration(metadata)).toEqual(EXPIRED_2020)
})

test('counts a cert without a use as a signing cert', () => {
  const metadata = buildIdPMetadata([{certBody: CERT_BODY_EXPIRED_2020}])
  expect(getSAMLCertExpiration(metadata)).toEqual(EXPIRED_2020)
})

test('reads a cert split across lines', () => {
  const wrappedCertBody = CERT_BODY_EXPIRING_2126.match(/.{1,64}/g)!.join('\n          ')
  const metadata = buildIdPMetadata([{certBody: wrappedCertBody, use: 'signing'}])
  expect(getSAMLCertExpiration(metadata)).toEqual(EXPIRING_2126)
})

test('returns null when there is no signing cert to read', () => {
  expect(getSAMLCertExpiration('not metadata')).toBeNull()
  expect(getSAMLCertExpiration(buildIdPMetadata([]))).toBeNull()
  expect(
    getSAMLCertExpiration(buildIdPMetadata([{certBody: 'bm90IGEgY2VydA==', use: 'signing'}]))
  ).toBeNull()
})
