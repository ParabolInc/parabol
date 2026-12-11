import type {Transaction} from 'kysely'
import type {TIntegrationProvider} from '../types/IntegrationProvider'
import type {DB, JsonObject} from '../types/pg'

interface IntegrationLogin {
  userId: string
  provider: Pick<
    TIntegrationProvider,
    'id' | 'service' | 'scope' | 'authStrategy' | 'orgId' | 'teamId'
  >
  /** The team the user connected from, null when they connected from their own settings. A webhook is only ever turned on for this team */
  teamId: string | null
  providerUserId: string | null
  /** Kept as it was when the provider gives none this time */
  accountName?: string | null
  meta: JsonObject | null
  tokens?: {
    accessToken: string
    refreshToken?: string | null
    accessTokenSecret?: string
    scopes?: string
    expiresAt?: Date | null
  }
}

// A call's transcript is matched to a meeting by time alone, so these are never a default on their own:
// they go to work on the team they were connected from, or nowhere until the user chooses
const SERVICES_USED_WHERE_CONNECTED: ReadonlySet<string> = new Set(['gmeet', 'zoom'])

/**
 * Saves a login once per user and provider account. A user's first login for a service becomes their default,
 * which works on every team. Any other login is put to use where it was connected: the provider's own team or
 * organization, else the team the user connected from. An expired login that is connected again gets its places back
 */
const upsertIntegration = async (trx: Transaction<DB>, login: IntegrationLogin) => {
  const {userId, provider, teamId, providerUserId, accountName, meta, tokens} = login
  const {id: providerId, service, scope, authStrategy} = provider
  const isWebhook = authStrategy === 'webhook' || authStrategy === 'sharedSecret'
  // a login saved before its account id was recorded can only be this account
  const savedIntegration = await trx
    .selectFrom('Integration')
    .select(['id', 'isDefault', 'isActive', 'expiredAt'])
    .where('userId', '=', userId)
    .where('providerId', '=', providerId)
    .where(({eb, or}) =>
      or([eb('providerUserId', 'is', null), eb('providerUserId', '=', providerUserId)])
    )
    .orderBy('providerUserId', (ob) => ob.asc().nullsLast())
    .forUpdate()
    .executeTakeFirst()
  const otherDefault = await trx
    .selectFrom('Integration')
    .select('id')
    .where('userId', '=', userId)
    .where('service', '=', service)
    .where('isActive', '=', true)
    .where('isDefault', '=', true)
    .$if(!!savedIntegration, (qb) => qb.where('id', '!=', savedIntegration!.id))
    .executeTakeFirst()
  const canBeDefault =
    scope === 'global' && !isWebhook && !SERVICES_USED_WHERE_CONNECTED.has(service) && !otherDefault
  // a login the user removed starts over, while one that is connected or expired keeps the role it had
  const hasRole = savedIntegration && (savedIntegration.isActive || savedIntegration.expiredAt)
  const isDefault = hasRole ? savedIntegration.isDefault && canBeDefault : canBeDefault
  if (savedIntegration && !hasRole) {
    await trx
      .deleteFrom('IntegrationAssignment')
      .where('integrationId', '=', savedIntegration.id)
      .execute()
  }
  const connection = {
    ...tokens,
    providerUserId,
    isDefault,
    ...(accountName && {accountName}),
    ...(meta !== null && {meta})
  }
  const integration = savedIntegration
    ? await trx
        .updateTable('Integration')
        .set({...connection, isActive: true, expiredAt: null})
        .where('id', '=', savedIntegration.id)
        .returning('id')
        .executeTakeFirstOrThrow()
    : await trx
        .insertInto('Integration')
        .values({...connection, userId, providerId, service})
        .returning('id')
        .executeTakeFirstOrThrow()
  if (isDefault) return integration.id
  const isOrgWide = scope === 'org' && !isWebhook
  const assignedTeamId = teamId ?? provider.teamId
  if (!isOrgWide && !assignedTeamId) return integration.id
  await trx
    .insertInto('IntegrationAssignment')
    .values({
      integrationId: integration.id,
      userId,
      service,
      ...(isOrgWide ? {orgId: provider.orgId} : {teamId: assignedTeamId})
    })
    .onConflict((oc) =>
      oc
        .columns(['userId', 'service', isOrgWide ? 'orgId' : 'teamId'])
        .doUpdateSet({integrationId: integration.id})
    )
    .execute()
  return integration.id
}

export default upsertIntegration
