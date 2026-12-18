import NullableDataLoader from './NullableDataLoader'
import normalizeResults from './normalizeResults'
import type RootDataLoader from './RootDataLoader'

// A numeric id parsed from a malformed GraphQL id is NaN, which no row has and Postgres refuses as an uncoded error
const isStoredKey = (id: string | number) => typeof id === 'string' || Number.isSafeInteger(id)

/**
 * Register a loader for types loaded by their {id: string} field.
 *
 * This is specially useful for postgres loading functions, but can be used for other types as well.
 */
export function primaryKeyLoaderMaker<KeyT extends string | number, ReturnT extends {id: KeyT}>(
  batchFn: (ids: readonly KeyT[]) => Promise<ReturnT[]>
) {
  return (parent: RootDataLoader) => {
    return new NullableDataLoader<KeyT, ReturnT, KeyT>(
      async (ids) => {
        const storedIds = ids.filter(isStoredKey)
        const result = storedIds.length > 0 ? await batchFn(storedIds) : []
        return normalizeResults(ids, result)
      },
      {...parent.dataLoaderOptions}
    )
  }
}
