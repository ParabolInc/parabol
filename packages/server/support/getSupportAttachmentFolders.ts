import type {AssetScopeEnum} from '../graphql/public/resolverTypes'
import SupportThreadId from './SupportThreadId'

export type SupportAssetFolder = {scope: AssetScopeEnum; scopeCode: string}

export default function getSupportAttachmentFolders(
  threadId: number,
  isInternal: boolean
): SupportAssetFolder[] {
  const scopeCode = SupportThreadId.toFolderCode(threadId)
  const scopes: AssetScopeEnum[] = isInternal ? ['Support', 'SupportNote'] : ['Support']
  return scopes.map((scope) => ({scope, scopeCode}))
}
