import DataLoader from 'dataloader'
import {matchesAnyKey} from '../postgres/matchesAnyKey'
import {selectIntegrationDimensionFieldMap} from '../postgres/select'
import type {IntegrationDimensionFieldMap} from '../postgres/types'
import type {Integrationproviderserviceenum} from '../postgres/types/pg'
import type RootDataLoader from './RootDataLoader'

export interface DimensionFieldMapKey {
  teamId: string
  service: Integrationproviderserviceenum
  repoId: string
  dimensionName: string
}

/** Every stored row for the repo/dimension across issue types, newest first; the caller picks the type-specific or fallback row */
export const integrationDimensionFieldMaps = (parent: RootDataLoader) =>
  new DataLoader<DimensionFieldMapKey, IntegrationDimensionFieldMap[], string>(
    async (keys) => {
      const fieldMaps = await selectIntegrationDimensionFieldMap()
        .where((eb) =>
          matchesAnyKey(eb, keys, {
            teamId: 'varchar',
            service: 'IntegrationProviderServiceEnum',
            repoId: 'varchar',
            dimensionName: 'varchar'
          })
        )
        .orderBy('updatedAt', 'desc')
        .orderBy('id', 'desc')
        .execute()
      return keys.map(({teamId, service, repoId, dimensionName}) =>
        fieldMaps.filter(
          (fieldMap) =>
            fieldMap.teamId === teamId &&
            fieldMap.service === service &&
            fieldMap.repoId === repoId &&
            fieldMap.dimensionName === dimensionName
        )
      )
    },
    {
      ...parent.dataLoaderOptions,
      cacheKeyFn: ({teamId, service, repoId, dimensionName}) =>
        `${teamId}:${service}:${repoId}:${dimensionName}`
    }
  )
