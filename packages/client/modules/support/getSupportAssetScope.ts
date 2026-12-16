import type {AssetScopeEnum} from '../../__generated__/useUploadUserAssetMutation.graphql'

const getSupportAssetScope = (isInternal: boolean): AssetScopeEnum =>
  isInternal ? 'SupportNote' : 'Support'

export default getSupportAssetScope
