import {type QueryCreator, type SelectQueryBuilder, sql} from 'kysely'
import type {DB, Integrationproviderscopeenum} from '../types/pg'

interface NewProvider {
  scope: Integrationproviderscopeenum
  serverBaseUrl?: string | null
}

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
    .updateTable('TeamMemberIntegrationAuth')
    .set({isActive: false})
    .where('isActive', '=', true)
    .where(
      'providerId',
      'in',
      currentProviderQuery
        .where('authStrategy', 'in', ['oauth1', 'oauth2'])
        .where(
          ({ref}) =>
            sql<boolean>`rtrim(${ref('serverBaseUrl')}, '/') is distinct from rtrim(${serverBaseUrl}, '/')`
        )
        // every deploy saves the global providers again, so they keep their logins
        .$if(scope === 'global', (qb) => qb.where('scope', '!=', 'global'))
    )
}

export default deactivateAuthsOnServerChange
