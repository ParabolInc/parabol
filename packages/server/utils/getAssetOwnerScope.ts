import type {AssetType} from '../fileStorage/FileStoreManager'
import type {AssetScopeEnum} from '../graphql/public/resolverTypes'
import type {Oauthscopeenum} from '../postgres/types/pg'

const OWNER_SCOPE_PREFIXES = {
  Page: 'pages',
  Team: 'teams',
  Organization: 'orgs',
  User: 'users',
  Support: null,
  SupportNote: null
} as const satisfies Record<AssetScopeEnum, string | null>

const getAssetOwnerScope = (
  assetScope: AssetScopeEnum,
  access: 'read' | 'write'
): Oauthscopeenum | null => {
  const prefix = OWNER_SCOPE_PREFIXES[assetScope]
  return prefix ? `${prefix}:${access}` : null
}

const SERVER_OWNER_CODES: Partial<Record<AssetScopeEnum, string>> = {
  User: 'aGhostUser',
  Organization: 'aGhostOrg'
}

export const canScopesReadAsset = (
  scopes: string[] | undefined,
  assetScope: AssetScopeEnum,
  scopeCode: string,
  assetType: AssetType
) => {
  const readScope = getAssetOwnerScope(assetScope, 'read')
  if (!readScope) return false
  return (
    (assetType === 'picture' && assetScope !== 'Page') ||
    SERVER_OWNER_CODES[assetScope] === scopeCode ||
    !!scopes?.includes(readScope)
  )
}

export default getAssetOwnerScope
