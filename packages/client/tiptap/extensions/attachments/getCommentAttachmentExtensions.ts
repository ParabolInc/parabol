import type {Extensions} from '@tiptap/core'
import type {TierEnum} from '../../../__generated__/useTipTapPageEditor_viewer.graphql'
import type {AssetScopeEnum} from '../../../__generated__/useUploadUserAssetMutation.graphql'
import type Atmosphere from '../../../Atmosphere'
import FileBlock from '../fileBlock/FileBlock'
import {FileUpload} from '../fileUpload/FileUpload'
import ImageBlock from '../imageBlock/ImageBlock'

export interface CommentAttachmentsConfig {
  assetScope: AssetScopeEnum
  scopeKey: string
  highestTier: TierEnum
  acceptsFiles: boolean
}

export const getCommentAttachmentExtensions = (
  config: CommentAttachmentsConfig,
  {atmosphere}: {atmosphere: Atmosphere; isEditable: boolean}
): Extensions => {
  const {assetScope, scopeKey, highestTier} = config
  return [
    ImageBlock.configure({compact: true, expandButton: false}),
    FileBlock,
    FileUpload.configure({atmosphere, assetScope, scopeKey, highestTier})
  ]
}
