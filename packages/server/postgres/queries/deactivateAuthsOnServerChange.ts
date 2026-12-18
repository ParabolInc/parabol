import {type QueryCreator, type SelectQueryBuilder, sql} from 'kysely'
import type {DB, Integrationproviderscopeenum} from '../types/pg'

interface NewProvider {
  scope: Integrationproviderscopeenum
  serverBaseUrl?: string | null
}

const isServerChanged = (serverBaseUrl: string | null) =>
  sql<boolean>`rtrim("serverBaseUrl", '/') is distinct from rtrim(${serverBaseUrl}, '/')`

// Add this to the statement that saves the provider, after locking currentProviderQuery in its own statement of the
// same transaction. Waiting for that lock first lets this statement see a login that was still being saved, and a lock
// taken in this statement would skip the provider, because the statement also updates it
const deactivateAuthsOnServerChange = (
  qc: QueryCreator<DB>,
  currentProviderQuery: SelectQueryBuilder<DB, 'IntegrationProvider', {id: number}>,
  newProvider: NewProvider
) => {
  const {scope, serverBaseUrl = null} = newProvider
  return qc
    .updateTable('Integration')
    .set({isActive: false})
    .where('isActive', '=', true)
    .where(
      'providerId',
      'in',
      currentProviderQuery
        .where('authStrategy', 'in', ['oauth1', 'oauth2'])
        .where(isServerChanged(serverBaseUrl))
        // every deploy saves the global providers again, so they keep their logins
        .$if(scope === 'global', (qb) => qb.where('scope', '!=', 'global'))
    )
}

// A channel the Mattermost plugin linked, and the token it gave for it, belong to the server that issued them,
// so they must never reach another one
const selectChannelLoginsOnServerChange = (
  qc: QueryCreator<DB>,
  currentProviderQuery: SelectQueryBuilder<DB, 'IntegrationProvider', {id: number}>,
  newProvider: NewProvider
) => {
  const {scope, serverBaseUrl = null} = newProvider
  return qc
    .selectFrom('Integration')
    .select('id')
    .where(
      'providerId',
      'in',
      currentProviderQuery
        .where('authStrategy', '=', 'sharedSecret')
        .where(isServerChanged(serverBaseUrl))
        .$if(scope === 'global', (qb) => qb.where('scope', '!=', 'global'))
    )
}

export const dropChannelLinksOnServerChange = (
  qc: QueryCreator<DB>,
  currentProviderQuery: SelectQueryBuilder<DB, 'IntegrationProvider', {id: number}>,
  newProvider: NewProvider
) =>
  qc
    .deleteFrom('NotificationChannel')
    .where(
      'integrationId',
      'in',
      selectChannelLoginsOnServerChange(qc, currentProviderQuery, newProvider)
    )

export const removeChannelLoginsOnServerChange = (
  qc: QueryCreator<DB>,
  currentProviderQuery: SelectQueryBuilder<DB, 'IntegrationProvider', {id: number}>,
  newProvider: NewProvider
) =>
  qc
    .updateTable('Integration')
    .set({isActive: false, accessToken: null, meta: null})
    .where('id', 'in', selectChannelLoginsOnServerChange(qc, currentProviderQuery, newProvider))

export default deactivateAuthsOnServerChange
