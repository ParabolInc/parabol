import type {GraphQLResolveInfo} from 'graphql'
import type AuthToken from '../../database/types/AuthToken'
import {getNewDataLoader} from '../../dataloader/getNewDataLoader'
import {type ShieldRule, shieldOptions} from '../../graphql/composeResolvers'
import permissions from '../../graphql/public/permissions'
import {ResourceGrants, type SerializedResourceGrants} from '../../graphql/public/ResourceGrants'
import {InMemoryRateLimiter} from '../../utils/rateLimiters/InMemoryRateLimiter'
import SupportMessageId from '../SupportMessageId'
import SupportThreadId from '../SupportThreadId'

type ResolveArgs = Parameters<ShieldRule['resolve']>

export type SupportRuleOptions = {
  authToken: AuthToken
  source?: Record<string, unknown>
  args?: Record<string, unknown>
  rateLimiter?: InMemoryRateLimiter
  grants?: SerializedResourceGrants
}

const getOperationType = (typeName: string) => {
  if (typeName === 'Mutation') return 'mutation'
  return typeName === 'Subscription' ? 'subscription' : 'query'
}

export const getSupportRule = (typeName: string, fieldName: string) =>
  (permissions as unknown as Record<string, Record<string, ShieldRule> | undefined>)[typeName]?.[
    fieldName
  ]

export async function resolveShieldRule(
  rule: ShieldRule,
  typeName: string,
  fieldName: string,
  {authToken, source, args, rateLimiter, grants}: SupportRuleOptions
) {
  const dataLoader = getNewDataLoader('resolveSupportRule')
  try {
    return await rule.resolve(
      source ?? (typeName === 'User' ? {id: authToken.sub} : {}),
      args ?? {
        orgId: 'supportGateOrg',
        id: SupportThreadId.join(1),
        threadId: SupportThreadId.join(1),
        messageId: SupportMessageId.join(1),
        userId: 'supportGateOther',
        content: '{}',
        status: 'resolved'
      },
      {
        authToken,
        dataLoader,
        rateLimiter: rateLimiter ?? new InMemoryRateLimiter({scheduleGc: false}),
        ip: '127.0.0.1',
        resourceGrants:
          grants &&
          new ResourceGrants(
            authToken.sub,
            grants.grantedOrgIds,
            grants.grantedTeamIds,
            grants.grantedPageIds,
            dataLoader
          ),
        _shield: {cache: {}}
      } as unknown as ResolveArgs[2],
      {
        fieldName,
        operation: {operation: getOperationType(typeName)}
      } as unknown as GraphQLResolveInfo,
      shieldOptions
    )
  } finally {
    dataLoader.dispose()
  }
}

export default async function resolveSupportRule(
  typeName: string,
  fieldName: string,
  options: SupportRuleOptions
) {
  const rule = getSupportRule(typeName, fieldName)
  if (!rule) throw new Error(`${typeName}.${fieldName} has no rule`)
  return resolveShieldRule(rule, typeName, fieldName, options)
}
