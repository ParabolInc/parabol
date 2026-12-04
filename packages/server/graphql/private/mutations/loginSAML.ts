import base64url from 'base64url'
import {GraphQLError} from 'graphql'
import getSSODomainFromEmail from 'parabol-client/utils/getSSODomainFromEmail'
import querystring from 'querystring'
import * as samlify from 'samlify'
import {InvoiceItemType} from '../../../../client/types/constEnums'
import adjustUserCount from '../../../billing/helpers/adjustUserCount'
import AuthToken from '../../../database/types/AuthToken'
import User from '../../../database/types/User'
import generateUID from '../../../generateUID'
import {logins} from '../../../metricsHandler'
import {USER_PREFERRED_NAME_LIMIT} from '../../../postgres/constants'
import getKysely from '../../../postgres/getKysely'
import {getUserByEmail} from '../../../postgres/queries/getUsersByEmails'
import {getUserById} from '../../../postgres/queries/getUsersByIds'
import encodeAuthToken from '../../../utils/encodeAuthToken'
import getRedis from '../../../utils/getRedis'
import getSAMLEntityId from '../../../utils/getSAMLEntityId'
import {isSingleTenantSSO} from '../../../utils/getSAMLURLFromEmail'
import {getSSOMetadataFromURL} from '../../../utils/getSSOMetadataFromURL'
import isSAMLAudience from '../../../utils/isSAMLAudience'
import isSAMLResponseForConnection from '../../../utils/isSAMLResponseForConnection'
import {Logger} from '../../../utils/Logger'
import logError from '../../../utils/logError'
import {annotateLogContext} from '../../../utils/requestLogContext'
import {consumeSAMLMetadataChangeRequest} from '../../../utils/samlMetadataChangeRequest'
import {samlXMLValidator} from '../../../utils/samlXMLValidator'
import assertAccountNotRemoved from '../../mutations/helpers/assertAccountNotRemoved'
import bootstrapNewUser from '../../mutations/helpers/bootstrapNewUser'
import getSignOnURL from '../../public/mutations/helpers/SAMLHelpers/getSignOnURL'
import type {SSORelayState} from '../../public/queries/SAMLIdP'
import type {MutationResolvers} from '../resolverTypes'
import {generateIdenticon} from './helpers/generateIdenticon'
import {shouldRefreshMetadata} from './helpers/shouldRefreshMetadata'

interface SAMLAssertionUse {
  key: string
  expiresAt: Date
}

// samlify checks for a replay before isSAMLResponseForConnection can run, so its cache only collects the
// assertion, and consumeSAMLAssertion uses it up once the response is known to be for this connection
const getServiceProvider = (assertionUses: SAMLAssertionUse[]) =>
  samlify.ServiceProvider({
    // every connection shares these settings, so isSAMLResponseForConnection checks the address instead
    wantAudienceCheck: false,
    replayCache: {
      saveIfAbsent: (key, expiresAt) => {
        assertionUses.push({key, expiresAt})
        return true
      }
    }
  })
samlify.setSchemaValidator(samlXMLValidator)

const consumeSAMLAssertion = async (assertionUse: SAMLAssertionUse | undefined) => {
  if (!assertionUse) {
    throw new GraphQLError('The SSO response was not checked for reuse', {
      extensions: {code: 'INTERNAL_SERVER_ERROR'}
    })
  }
  const {key, expiresAt} = assertionUse
  const result = await getRedis()
    .set(`samlAssertion:${key}`, '1', 'PXAT', expiresAt.getTime(), 'NX')
    .catch((originalError) => {
      throw new GraphQLError('Could not check if the SSO response was already used', {
        originalError,
        extensions: {code: 'INTERNAL_SERVER_ERROR'}
      })
    })
  if (result !== 'OK') {
    throw new GraphQLError('ERR_REPLAYED_ASSERTION', {extensions: {code: 'BAD_USER_INPUT'}})
  }
}

const CLAIM_SPEC = {
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': 'email',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name': 'name',
  'http://schemas.microsoft.com/identity/claims/displayname': 'displayname'
}

const getRelayState = (body: querystring.ParsedUrlQuery) => {
  let relayState = {} as SSORelayState
  try {
    relayState = JSON.parse(base64url.decode(body.RelayState as string))
  } catch {
    // ignore
  }
  return relayState
}

const getUserByEmailOrPersistentNameId = async (
  email: string,
  persistentNameId: string | undefined,
  domains: string[]
) => {
  const user = await getUserByEmail(email)
  if (user) return user
  if (!persistentNameId) return null
  const pg = getKysely()
  const userByPersistentNameId = await pg
    .selectFrom('User')
    .selectAll()
    .where('persistentNameId', '=', persistentNameId)
    .limit(1)
    .executeTakeFirst()
  if (!userByPersistentNameId) return null
  // Do not blindly trust the IdP. Verify that it has control over the email address
  const ssoDomain = getSSODomainFromEmail(userByPersistentNameId.email)
  if (!isSingleTenantSSO && (!ssoDomain || !domains.includes(ssoDomain))) {
    // don't blindly trust the IdP unless there is only 1
    return new Error(`${userByPersistentNameId.email} does not belong to ${domains.join(', ')}`)
  }
  // At this point we can trust that the IdP controls this account and has changed the users email address
  await pg.updateTable('User').set({email}).where('id', '=', userByPersistentNameId.id).execute()
  return userByPersistentNameId
}

const loginSAML: MutationResolvers['loginSAML'] = async (
  _source,
  {samlName, queryString},
  context
) => {
  const {dataLoader} = context
  const pg = getKysely()

  const normalizedName = samlName.trim().toLowerCase()
  const body = querystring.parse(queryString)
  const relayState = getRelayState(body)
  const {metadataChangeId, isInvited} = relayState
  const metadataChange = metadataChangeId
    ? await consumeSAMLMetadataChangeRequest(metadataChangeId)
    : null
  if (metadataChangeId && !metadataChange) {
    throw new GraphQLError('The metadata update request has expired. Please try again.', {
      extensions: {code: 'CONFLICT'}
    })
  }
  if (metadataChange && metadataChange.samlId !== normalizedName) {
    throw new GraphQLError('The metadata update request is for a different SSO connection.', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const newMetadataURL = metadataChange?.metadataURL
  const doc = await dataLoader.get('saml').load(normalizedName)
  dataLoader.get('saml').clear(normalizedName)

  if (!doc) {
    // Often the SAML Domain is confused with the email domain, so let's check that and give a helpful error
    const saml = await dataLoader.get('samlByDomain').load(normalizedName)
    if (saml) {
      throw new GraphQLError(
        `SSO is enabled for ${normalizedName} but the SAML Entity IDs do not match. Please check your IdP's settings.`,
        {extensions: {code: 'NOT_FOUND'}}
      )
    }
    throw new GraphQLError(`Ask customer service to enable SSO for ${normalizedName}.`, {
      extensions: {code: 'NOT_FOUND'}
    })
  }
  const {
    domains,
    metadata: existingMetadata,
    metadataURL: existingMetadataURL,
    orgId,
    samlOrgAttribute
  } = doc
  if (orgId) {
    annotateLogContext({orgId})
  }

  const shouldRefresh = !newMetadataURL && shouldRefreshMetadata(doc)
  const fetchMetadataUrl = newMetadataURL || (shouldRefresh ? existingMetadataURL : null)
  if (fetchMetadataUrl) {
    console.log('Fetching new SAML metadata', {
      shouldRefresh,
      newMetadataURL
    })
  }

  const newMetadata = fetchMetadataUrl ? await getSSOMetadataFromURL(fetchMetadataUrl) : undefined
  if (newMetadata instanceof Error) {
    throw new GraphQLError(newMetadata.message, {extensions: {code: 'SERVICE_UNAVAILABLE'}})
  }
  const metadata = newMetadata || existingMetadata
  if (!metadata) {
    throw new GraphQLError('No metadata found! Please contact customer service', {
      extensions: {code: 'NOT_FOUND'}
    })
  }
  let idp
  try {
    idp = samlify.IdentityProvider({metadata: metadata.trim()})
  } catch (e) {
    Logger.warn('Could not read SAML metadata', {
      extras: {samlId: normalizedName, reason: String(e).slice(0, 200)}
    })
    throw new GraphQLError('Invalid metadata. It could not be read', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }
  const assertionUses: SAMLAssertionUse[] = []
  let loginResponse
  try {
    loginResponse = await getServiceProvider(assertionUses).parseLoginResponse(idp, 'post', {
      body
    })
  } catch (e) {
    const message =
      e instanceof Error ? e.message : typeof e === 'string' ? e : 'parseLoginResponse failed'
    throw new GraphQLError(message, {extensions: {code: 'BAD_USER_INPUT'}})
  }
  if (!loginResponse) {
    throw new GraphQLError('Error with query from identity provider', {
      extensions: {code: 'BAD_USER_INPUT'}
    })
  }

  const {extract} = loginResponse
  if (!isSAMLResponseForConnection(extract, normalizedName)) {
    throw new GraphQLError(
      "This SSO response is for a different app or connection. Please check the ACS URL and Entity ID in your IdP's settings.",
      {extensions: {code: 'FORBIDDEN'}}
    )
  }
  await consumeSAMLAssertion(assertionUses[0])
  const attributes = extract.attributes ?? {}
  const nameID = extract.nameID!
  const normalizedAttributes = Object.fromEntries(
    Object.entries(attributes).map(([key, value]) => {
      const normalizedKey = CLAIM_SPEC[key as keyof typeof CLAIM_SPEC] ?? key.toLowerCase()
      // This happens if the IdP sends duplicate claims
      if (Array.isArray(value)) {
        return [normalizedKey, Array.from(new Set(value.map(String))).toString()]
      }
      return [normalizedKey, String(value)]
    })
  )

  const {
    email: inputEmail,
    emailaddress,
    displayname,
    name,
    persistentuserid,
    persistentnameid
  } = normalizedAttributes
  const preferredName = displayname || name || nameID
  const persistentNameId = persistentnameid || persistentuserid || nameID
  const email = inputEmail?.toLowerCase() || emailaddress?.toLowerCase()
  if (!email) {
    throw new GraphQLError(
      `Email attribute is missing from the SAML response. The following attributes were included: ${Object.keys(attributes).join(', ') || '<None>'}`,
      {extensions: {code: 'BAD_USER_INPUT'}}
    )
  }
  if (email.length > USER_PREFERRED_NAME_LIMIT) {
    throw new GraphQLError('Email is too long', {extensions: {code: 'BAD_USER_INPUT'}})
  }
  const ssoDomain = getSSODomainFromEmail(email)
  if (!ssoDomain || !domains.includes(ssoDomain)) {
    if (!isSingleTenantSSO) {
      // don't blindly trust the IdP unless there is only 1
      throw new GraphQLError(`${email} does not belong to ${domains.join(', ')}`, {
        extensions: {code: 'FORBIDDEN'}
      })
    }
  }

  const user = await getUserByEmailOrPersistentNameId(email, persistentNameId, domains)
  if (user instanceof Error) throw new GraphQLError(user.message, {extensions: {code: 'FORBIDDEN'}})
  if (user) assertAccountNotRemoved(user)

  if (newMetadata) {
    // A metadata change is confirmed by the org admin who requested it signing in through the new IdP.
    // Refreshing the stored URL (auto) is allowed on every login.
    if (metadataChange) {
      if (!orgId || !user || user.id !== metadataChange.requestedBy) {
        throw new GraphQLError(
          'Only the org admin who requested the metadata update can confirm it',
          {extensions: {code: 'FORBIDDEN'}}
        )
      }
      const organizationUser = await dataLoader
        .get('organizationUsersByUserIdOrgId')
        .load({orgId, userId: user.id})
      if (organizationUser?.role !== 'ORG_ADMIN') {
        throw new GraphQLError('Only org admins can update SAML metadata', {
          extensions: {code: 'FORBIDDEN'}
        })
      }
    }
    // Revalidate metadata & persist to DB
    // Generate the URL to verify the metadata, don't persist it as it needs to be generated fresh
    const url = getSignOnURL(metadata, normalizedName)
    if (url instanceof Error) {
      throw new GraphQLError(url.message, {extensions: {code: 'BAD_USER_INPUT'}})
    }
    await pg
      .updateTable('SAML')
      .set({metadata: newMetadata, metadataURL: fetchMetadataUrl})
      .where('id', '=', normalizedName)
      .execute()
  }

  if (!isSAMLAudience(extract, normalizedName)) {
    Logger.warn('Accepted a SAML response with a different audience', {
      extras: {
        samlId: normalizedName,
        audience: extract.audience,
        entityId: getSAMLEntityId(normalizedName)
      }
    })
  }

  if (user) {
    if (persistentNameId && !user.persistentNameId) {
      await pg.updateTable('User').set({persistentNameId}).where('id', '=', user.id).execute()
    }
    const tms = await dataLoader.get('teamIdsByUserId').load(user.id)
    const authToken = new AuthToken({sub: user.id, tms, rol: user.rol})
    assertAccountNotRemoved(await getUserById(user.id))
    context.authToken = authToken
    logins.inc({method: 'saml'})
    return {
      userId: user.id,
      authToken: encodeAuthToken(authToken),
      isNewUser: false
    }
  }

  const userId = `sso|${generateUID()}`
  const picture = await generateIdenticon(userId, preferredName)
  const tempUser = new User({
    id: userId,
    email,
    preferredName,
    picture
  })

  // find orgs specified in the SAML claim
  const orgIds = await (async () => {
    if (!samlOrgAttribute) {
      return []
    }
    const samlOrgIdsAttribute = attributes[samlOrgAttribute]
    if (!samlOrgIdsAttribute) {
      // This is probably a misconfiguration but should not stop us from accepting the new user
      logError(
        new Error(
          `The SAML attribute ${samlOrgAttribute} is missing from the SAML response. The following attributes were included: ${Object.keys(attributes).join(', ')}`
        )
      )
      return []
    }
    const samlOrgIds = Array.isArray(samlOrgIdsAttribute)
      ? samlOrgIdsAttribute
      : [samlOrgIdsAttribute]
    if (samlOrgIds.length === 0) {
      return []
    }
    const orgs = await pg
      .selectFrom('Organization')
      .select('id')
      .where('samlId', 'in', samlOrgIds)
      .execute()
    return orgs.map(({id}) => id)
  })()

  // if we don't provision via SAML claim, we default to the orgId from the SAML document
  if (!samlOrgAttribute && orgId) {
    orgIds.push(orgId)
  }

  const isOrganic = orgIds.length === 0 && !isInvited
  context.authToken = await bootstrapNewUser(tempUser, isOrganic, dataLoader)

  await Promise.all(
    orgIds.map((orgId) => adjustUserCount(userId, orgId, InvoiceItemType.ADD_USER, dataLoader))
  )

  logins.inc({method: 'saml'})
  return {
    userId,
    authToken: encodeAuthToken(context.authToken),
    isNewUser: true
  }
}

export default loginSAML
