import {type NodeViewProps, NodeViewWrapper} from '@tiptap/react'
import {useEffect, useMemo, useState} from 'react'
import useEventCallback from '~/hooks/useEventCallback'
import type {FileBlockAttrs} from '../../../shared/tiptap/extensions/FileBlockBase'
import {downloadFile} from './downloadFile'
import {FileBlockCard} from './FileBlockCard'
import {FileBlockVideo} from './FileBlockVideo'
import {isPlayableVideoType} from './isPlayableVideoType'
import {useEmbedNewUserAsset} from './useEmbedNewUserAsset'
import {useFileRename} from './useFileRename'

export const FileBlockView = (props: NodeViewProps) => {
  const {editor, node, selected, updateAttributes} = props
  const {name, size, src, fileType} = node.attrs as FileBlockAttrs
  const {scopeKey, assetScope} = editor.extensionStorage.fileUpload
  const {compact} = editor.storage.imageBlock
  const {isPending, isBlocked} = useEmbedNewUserAsset(src, scopeKey, assetScope, editor)
  const isPlayableVideo = useMemo(() => isPlayableVideoType(fileType), [fileType])
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showsPlayer = isPlayableVideo && !compact && !isBlocked && !isPending && failedSrc !== src
  const rename = useFileRename(name, updateAttributes)

  const onDownload = () => {
    if (isBlocked) {
      if (/^https?:\/\//i.test(src)) window.open(src, '_blank', 'noopener,noreferrer')
      return
    }
    downloadFile(src, name)
  }
  const onEnter = useEventCallback(() => {
    if (selected) {
      onDownload()
    }
  })
  useEffect(() => {
    editor.on('enter', onEnter)
    return () => {
      editor.off('enter', onEnter)
    }
  }, [editor])

  const fileProps = {
    name,
    size,
    fileType,
    isEditable: editor.isEditable,
    rename
  }
  return (
    <NodeViewWrapper>
      {showsPlayer ? (
        <FileBlockVideo
          {...fileProps}
          src={src}
          onDownload={onDownload}
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <FileBlockCard
          {...fileProps}
          isPending={isPending}
          isCompact={compact}
          onDownload={onDownload}
        />
      )}
    </NodeViewWrapper>
  )
}
