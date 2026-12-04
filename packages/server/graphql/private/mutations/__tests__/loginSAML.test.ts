import base64url from 'base64url'
import {GraphQLError, type GraphQLResolveInfo} from 'graphql'
import type {ServiceProviderSettings} from 'samlify/types/src/types'
import generateUID from '../../../../generateUID'
import getKysely from '../../../../postgres/getKysely'
import {getSSOMetadataFromURL} from '../../../../utils/getSSOMetadataFromURL'
import {Logger} from '../../../../utils/Logger'
import type {GQLContext} from '../../../graphql'
import type {SSORelayState} from '../../../public/queries/SAMLIdP'
import loginSAML from '../loginSAML'

const mockParseLoginResponse = jest.fn()
const mockSet = jest.fn()
const mockConsumeSAMLMetadataChangeRequest = jest.fn()
const mockGetUserById = jest.fn()

jest.mock('samlify', () => ({
  ...jest.requireActual('samlify'),
  ServiceProvider: ({replayCache}: ServiceProviderSettings) => ({
    parseLoginResponse: () => mockParseLoginResponse(replayCache)
  })
}))
jest.mock('../../../../appOrigin', () => ({__esModule: true, default: 'https://app.example.com'}))
jest.mock('../../../../utils/getRedis', () => ({__esModule: true, default: () => ({set: mockSet})}))
jest.mock('../../../../utils/getSSOMetadataFromURL', () => ({getSSOMetadataFromURL: jest.fn()}))
jest.mock('../../../../utils/samlMetadataChangeRequest', () => ({
  consumeSAMLMetadataChangeRequest: (id: string) => mockConsumeSAMLMetadataChangeRequest(id)
}))
jest.mock('../../../../postgres/queries/getUsersByEmails', () => ({
  getUserByEmail: async () => ({id: 'ana', rol: null, persistentNameId: 'ana'})
}))
jest.mock('../../../../postgres/queries/getUsersByIds', () => ({
  getUserById: (id: string) => mockGetUserById(id)
}))

const info = {} as GraphQLResolveInfo
const resolve = loginSAML
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

const samlId = `acme-${generateUID().toLowerCase()}`
const entityId = `https://app.example.com/saml-metadata/${samlId}`
const metadata = `<EntityDescriptor entityID="https://idp.example.com/metadata" xmlns="urn:oasis:names:tc:SAML:2.0:metadata">
  <IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://idp.example.com/sso/saml"/>
  </IDPSSODescriptor>
</EntityDescriptor>`

const UNREADABLE_METADATA_ERROR = {
  message: 'Invalid metadata. It could not be read',
  extensions: {code: 'BAD_USER_INPUT'}
}

const warn = jest.spyOn(Logger, 'warn').mockImplementation(() => {})

const signIn = async (storedMetadata = metadata, relayState: SSORelayState = {}) => {
  const loaded = {
    saml: {id: samlId, domains: ['example.com'], metadata: storedMetadata, orgId: 'acmeOrg'},
    organizationUsersByUserIdOrgId: {role: 'ORG_ADMIN'},
    teamIdsByUserId: []
  }
  const context = {
    dataLoader: {
      get: (name: keyof typeof loaded) => ({load: async () => loaded[name], clear: () => {}})
    }
  } as unknown as GQLContext
  const queryString = `RelayState=${base64url.encode(JSON.stringify(relayState))}`
  return resolve({}, {samlName: samlId, queryString}, context, info)
}

const changeMetadata = (newMetadata: string, storedMetadata?: string) => {
  const metadataURL = 'https://idp.example.com/metadata'
  mockConsumeSAMLMetadataChangeRequest.mockResolvedValue({samlId, metadataURL, requestedBy: 'ana'})
  jest.mocked(getSSOMetadataFromURL).mockResolvedValue(newMetadata)
  return signIn(storedMetadata, {metadataChangeId: 'change1'})
}

const mockResponse = (audience: string) => {
  mockParseLoginResponse.mockImplementation(
    async (replayCache: ServiceProviderSettings['replayCache']) => {
      await replayCache!.saveIfAbsent(generateUID(), new Date(Date.now() + 60_000))
      return {
        extract: {
          audience,
          audienceRestriction: `<AudienceRestriction><Audience>${audience}</Audience></AudienceRestriction>`,
          subjectConfirmation: {recipient: `https://app.example.com/saml/${samlId}`},
          nameID: 'ana',
          attributes: {email: 'ana@example.com'}
        }
      }
    }
  )
}

beforeEach(() => {
  process.env.HOST = 'app.example.com'
  delete process.env.SAML_ISSUER
  mockSet.mockResolvedValue('OK')
  mockGetUserById.mockResolvedValue({id: 'ana', isRemoved: false})
  mockResponse(entityId)
})

afterAll(async () => {
  const pg = getKysely()
  await pg.deleteFrom('SAML').where('id', '=', samlId).execute()
  await pg.destroy()
})

test('logs an Audience that is not our entity id, and still signs in', async () => {
  await expect(signIn()).resolves.toMatchObject({userId: 'ana', isNewUser: false})
  expect(warn).not.toHaveBeenCalled()

  mockResponse('Parabol')
  await expect(signIn()).resolves.toMatchObject({userId: 'ana', isNewUser: false})
  expect(warn).toHaveBeenCalledWith('Accepted a SAML response with a different audience', {
    extras: {samlId, audience: 'Parabol', entityId}
  })
})

test('refuses sign-in when Redis fails, without repeating its error', async () => {
  mockSet.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.5:6379'))
  await expect(signIn()).rejects.toMatchObject({
    message: 'Could not check if the SSO response was already used',
    extensions: {code: 'INTERNAL_SERVER_ERROR'}
  })
})

test('refuses stored metadata it cannot read', async () => {
  await expect(signIn('not metadata')).rejects.toMatchObject(UNREADABLE_METADATA_ERROR)
})

test('refuses new metadata it cannot read, and only logs a short reason', async () => {
  const file = `${'Text before the metadata. '.repeat(20)}${metadata}`
  await expect(changeMetadata(file)).rejects.toMatchObject(UNREADABLE_METADATA_ERROR)
  expect(warn).toHaveBeenCalledWith('Could not read SAML metadata', {
    extras: {samlId, reason: expect.stringMatching(/^ParseError.{1,190}$/)}
  })
})

test('stored metadata that cannot be read can still be replaced', async () => {
  const pg = getKysely()
  await pg.insertInto('SAML').values({id: samlId, metadata: 'not metadata'}).execute()
  await expect(changeMetadata(metadata, 'not metadata')).resolves.toMatchObject({userId: 'ana'})
  const saml = await pg
    .selectFrom('SAML')
    .select('metadata')
    .where('id', '=', samlId)
    .executeTakeFirst()
  expect(saml).toEqual({metadata})
})

test('a SAML sign-in signs no one in when the account is removed while signing in', async () => {
  const loaded = {
    saml: {id: samlId, domains: ['example.com'], metadata, orgId: 'acmeOrg'},
    teamIdsByUserId: []
  }
  const context = {
    dataLoader: {
      get: (name: keyof typeof loaded) => ({
        load: async () => {
          if (name === 'teamIdsByUserId') {
            mockGetUserById.mockResolvedValue({id: 'ana', isRemoved: true})
          }
          return loaded[name]
        },
        clear: () => {}
      })
    }
  } as unknown as GQLContext
  const error = await Promise.resolve(
    resolve({}, {samlName: samlId, queryString: ''}, context, info)
  ).catch((e: unknown) => e)
  expect(error).toBeInstanceOf(GraphQLError)
  expect(error).toMatchObject({
    message: 'This account has been removed',
    extensions: {code: 'FORBIDDEN'}
  })
  expect(mockGetUserById).toHaveBeenCalledWith('ana')
  expect(context.authToken).toBeUndefined()
})
