import appOrigin from '../appOrigin'

const SUPPORT_ASSET_PATH =
  /^\/assets\/(Support|SupportNote|User)\/([^/]+)\/assets\/([\w-]+\.[\w-]+)$/

type SupportAssetScope = 'Support' | 'SupportNote' | 'User'

export interface SupportAsset {
  scope: SupportAssetScope
  scopeCode: string
  name: string
}

const isSupportAssetScope = (scope: string | undefined): scope is SupportAssetScope =>
  scope === 'Support' || scope === 'SupportNote' || scope === 'User'

export default function parseSupportAssetSrc(src: unknown): SupportAsset | null {
  if (typeof src !== 'string' || !URL.canParse(src)) return null
  const url = new URL(src)
  if (url.origin !== appOrigin || src !== `${appOrigin}${url.pathname}`) return null
  const [, scope, scopeCode, name] = url.pathname.match(SUPPORT_ASSET_PATH) ?? []
  if (!isSupportAssetScope(scope) || !scopeCode || !name) return null
  return {scope, scopeCode, name}
}
