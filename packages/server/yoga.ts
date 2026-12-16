import type uws from 'uWebSockets.js'
import {readFileSync} from 'node:fs'
import path from 'node:path'
import {useDeferStream} from '@graphql-yoga/plugin-defer-stream'
import {usePersistedOperations} from '@graphql-yoga/plugin-persisted-operations'
import {useCookies} from '@whatwg-node/server-plugin-cookies'
import {GraphQLError} from 'graphql'
import {createYoga, type GraphQLParams, useReadinessCheck} from 'graphql-yoga'
import {sql} from 'kysely'
import getProjectRoot from '../../scripts/webpack/utils/getProjectRoot'
import {MAX_FILE_SIZE_PAID} from '../client/utils/constants'
import sleep from '../client/utils/sleep'
import type AuthToken from './database/types/AuthToken'
import {getIsBusy} from './getIsBusy'
import {getIsShuttingDown} from './getIsShuttingDown'
import getRateLimiter from './graphql/getRateLimiter'
import type {MutationResolvers, QueryResolvers, Resolver} from './graphql/private/resolverTypes'
import {getFullSchema} from './graphql/private/rootSchema'
import type {ResourceGrants} from './graphql/public/ResourceGrants'
import rootSchema from './graphql/public/rootSchema'
import {useLicenseReadOnly} from './license/useLicenseReadOnly'
import {ENABLE_METRICS, graphqlPrometheusPlugin} from './metricsHandler'
import getKysely from './postgres/getKysely'
import {TRACING_ENABLED} from './tracing/initTracing'
import {useTracing} from './tracing/useTracing'
import getRequestCredential from './utils/getRequestCredential'
import getVerifiedAuthToken from './utils/getVerifiedAuthToken'
import {Logger} from './utils/Logger'
import maskErrorWithTraceId from './utils/maskErrorWithTraceId'
import {useAPIAccess} from './utils/useAPIAccess'
import {useArmor} from './utils/useArmor'
import {useAuditLogs} from './utils/useAuditLogs'
import {useCheckBlacklist} from './utils/useCheckBlacklist'
import {useCurrentTeamIds} from './utils/useCurrentTeamIds'
import {useDisposeDataloader} from './utils/useDisposeDataloader'
import {useErrorLogging} from './utils/useErrorLogging'
import {useNestedSchemaFallback} from './utils/useNestedSchemaFallback'
import {useNonNegativePageSizes} from './utils/useNonNegativePageSizes'
import {useRemoveDuplicateTransferEncoding} from './utils/useRemoveDuplicateTransferEncoding'
import {useSchemaLink} from './utils/useSchemaLink'
import {useSocketSubscriptions} from './utils/useSocketSubscriptions'
import {useVendorWait} from './utils/vendorWait'

type OperationResolvers = QueryResolvers & MutationResolvers
type ExtractArgs<T> = T extends Resolver<any, any, any, infer Args> ? Args : never
type ExcludedArgs = {
  [P in keyof OperationResolvers]?: Array<keyof ExtractArgs<OperationResolvers[P]>>
}
type ExcludedOps = Array<keyof OperationResolvers>

export interface ServerContext {
  req: uws.HttpRequest
  res: uws.HttpResponse
  ip: string
  authToken: AuthToken | null
  // the teams an HTTP request's token was issued with. authToken.tms holds the current ones
  tokenTeamIds?: string[]
  docId?: string | null | undefined
  // the cost of the adhoc query. undefined if it is a persisted query
  apiCost?: number
  // present if the request is from a Personal Access Token or an OAuth access token
  resourceGrants?: ResourceGrants
  personalAccessTokenId?: string
  // an OAuth access token bound to a resource is accepted only where this names that resource
  expectedResource?: string
  traceparent?: string
  sessionId?: string
  socketId?: string
}

export interface UserContext {
  rateLimiter: ReturnType<typeof getRateLimiter>
}

export const extractPersistedOperationId = (
  params: GraphQLParams & {docId?: string; operationName?: string | null}
) => {
  return params.docId!
}

const queryMap = {} as Record<string, string | undefined>
// In development the map is read off disk instead of bundled, because relay keeps persisting queries while the server runs
const primeQueryMap = () => {
  if (__PRODUCTION__) return
  let primed: Record<string, string>
  try {
    primed = JSON.parse(readFileSync(path.join(getProjectRoot()!, 'queryMap.json'), 'utf-8'))
  } catch {
    Logger.warn('queryMap.json not found. Run `pnpm relay:build`')
    return
  }
  Object.keys(primed).forEach((key) => {
    queryMap[key] = primed[key]!.replace('@stream_HACK', '@stream')
  })
}
primeQueryMap()

export const getPersistedOperation = async (docId: string) => {
  let queryString = queryMap[docId]
  if (!queryString && !__PRODUCTION__) {
    // a query that was written after the server started
    primeQueryMap()
    queryString = queryMap[docId]
  }
  if (!queryString) {
    const queryStringRes = await getKysely()
      .selectFrom('QueryMap')
      .select('query')
      .where('id', '=', docId)
      .executeTakeFirst()
    // Relay only supports @stream internally, so we call it @stream_HACK
    // so relay will compile it & ignore it on the client
    queryString = queryStringRes?.query.replace('@stream_HACK', '@stream')
    if (queryString) {
      queryMap[docId] = queryString
    }
  }
  return queryString || null
}

export const makeUnknownOperationError = () =>
  new GraphQLError('Parabol doesn’t recognize this request', {
    extensions: {code: 'PERSISTED_QUERY_NOT_IN_LIST'}
  })

// the largest upload plus the multipart boundaries and operations JSON that wrap it
const MAX_REQUEST_BODY_SIZE = MAX_FILE_SIZE_PAID + 1_000_000

export const yoga = createYoga<ServerContext, UserContext>({
  graphqlEndpoint: '/graphql',
  cors: false,
  landingPage: false,
  logging: Logger,
  maskedErrors: {maskError: maskErrorWithTraceId},
  maxRequestBodySize: MAX_REQUEST_BODY_SIZE,
  plugins: [
    useRemoveDuplicateTransferEncoding,
    useSchemaLink,
    useNestedSchemaFallback(),
    useDisposeDataloader,
    useAPIAccess(),
    // after useAPIAccess, which tells an access token why it can't subscribe, and before useErrorLogging and useTracing,
    // so a refused subscription never starts a trace span that only its subscribe would end
    useSocketSubscriptions,
    useCurrentTeamIds(),
    useArmor(),
    useNonNegativePageSizes(),
    useAuditLogs({
      excludeArgs: {
        acceptTeamInvitation: ['invitationToken'],
        loginWithPassword: ['password'],
        resetPassword: ['token', 'newPassword'],
        signUpWithPassword: ['password', 'invitationToken'],
        verifyEmail: ['verificationToken'],
        uploadIdPMetadata: ['file'],
        uploadOrgImage: ['file'],
        uploadUserAsset: ['file'],
        uploadUserImage: ['file']
      } satisfies ExcludedArgs,
      includeOps: new Set([
        'acceptRequestToJoinDomain',
        'acceptTeamInvitation',
        'addApprovedOrganizationDomains',
        'addIntegrationProvider',
        'addIntegration',
        'archiveOrganization',
        'archiveTeam',
        'assignSAMLIdToOrg',
        'changeEmailDomain',
        'createImposterToken',
        'createOAuth1AuthorizeUrl',
        'createOAuthAPICode',
        'createPersonalAccessToken',
        'createStripeSubscription',
        'deleteUser',
        'denyPushInvitation',
        'disconnectSAML',
        'downgradeToStarter',
        'dumpHeap',
        'emailPasswordReset',
        'exportPagesToConfluence',
        'hardDeleteUser',
        'invalidateSessions',
        'inviteToTeam',
        'joinTeam',
        'lockOrganizations',
        'loginSAML',
        'loginWithGoogle',
        'loginWithMicrosoft',
        'loginWithPassword',
        'moveTeamToOrg',
        'promoteToTeamLead',
        'pushInvitation',
        'removeAllSlackAuths',
        'removeApprovedOrganizationDomains',
        'removeAuthIdentity',
        'removeFeatureFlagOwner',
        'removeIntegrationProvider',
        'removeOrgUsers',
        'removeIntegration',
        'removeTeamMember',
        'removeTeamMemberIntegrationAuth',
        'requestSAMLMetadataChange',
        'resetPassword',
        'revokeOAuthAPIGrant',
        'setOrgUserRole',
        'setOrganizationDomain',
        'signOut',
        'signUpWithPassword',
        'stripeUpdateCreditCard',
        'toggleAIFeatures',
        'toggleAllowInsights',
        'toggleFeatureFlag',
        'toggleTeamPrivacy',
        'updateAutoJoin',
        'updateCreditCard',
        'updateEmail',
        'updateIntegrationProvider',
        'updateIntegrationRepoAccess',
        'updatePageAccess',
        'updatePersonalAccessToken',
        'updateSAML',
        'updateSCIM',
        'updateUserProfile',
        'uploadIdPMetadata',
        'uploadOrgImage',
        'uploadUserAsset',
        'uploadUserImage',
        'verifyDomain',
        'verifyEmail'
      ] satisfies ExcludedOps)
    }),
    useErrorLogging(),
    ...(TRACING_ENABLED ? [useTracing()] : []),
    ...(ENABLE_METRICS ? [useVendorWait(), graphqlPrometheusPlugin] : []),
    useDeferStream(),
    usePersistedOperations({
      async allowArbitraryOperations(request) {
        const {headers} = request
        const credential = getRequestCredential({
          cookie: headers.get('cookie'),
          authorization: headers.get('authorization'),
          applicationAuthorization: headers.get('x-application-authorization')
        })
        if (credential.kind === 'pat' || credential.kind === 'oauth') return true
        if (credential.kind === 'none') return false
        return getVerifiedAuthToken(credential.token, false)?.rol === 'su'
      },
      skipDocumentValidation: true,
      extractPersistedOperationId,
      getPersistedOperation,
      customErrors: {notFound: makeUnknownOperationError}
    }),
    useCheckBlacklist(),
    useLicenseReadOnly(),
    useReadinessCheck({
      check: async () => {
        const isUnavailable = getIsShuttingDown() || getIsBusy()
        if (isUnavailable) return false
        const res = await Promise.race([sql`SELECT 1`.execute(getKysely()), sleep(5000)])
        if (!res) return false
        return true
      }
    }),
    useCookies()
  ],
  schema: ({authToken}) => (authToken?.rol === 'su' ? getFullSchema() : rootSchema),

  context: () => {
    const rateLimiter = getRateLimiter()
    return {rateLimiter}
  }
})
