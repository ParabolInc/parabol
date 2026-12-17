import {type NodeViewProps, NodeViewWrapper} from '@tiptap/react'
import {useEffect, useMemo, useState} from 'react'
import useEventCallback from '~/hooks/useEventCallback'
import type {FileBlockAttrs} from '../../../shared/tiptap/extensions/FileBlockBase'
import {downloadFile} from './downloadFile'
import {FileBlockCard} from './FileBlockCard'
import {FileBlockUpload} from './FileBlockUpload'
import {FileBlockVideo} from './FileBlockVideo'
import {isPlayableVideoType} from './isPlayableVideoType'
import {getEmbedPhase, useEmbedNewUserAsset} from './useEmbedNewUserAsset'
import {useFileRename} from './useFileRename'
import {useLocalPoster} from './useLocalPoster'

export const FileBlockView = (props: NodeViewProps) => {
  const {editor, getPos, node, selected, updateAttributes} = props
  const {name, size, src, fileType, poster, aspectRatio, displayMode} = node.attrs as FileBlockAttrs
  const {scopeKey, assetScope} = editor.extensionStorage.fileUpload
  const {compact} = editor.storage.imageBlock
  const {isPending, isBlocked} = useEmbedNewUserAsset(src, scopeKey, assetScope, editor)
  const isPlayableVideo = useMemo(() => isPlayableVideoType(fileType), [fileType])
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const canShowPlayer = isPlayableVideo && !compact && !isBlocked && !isPending && failedSrc !== src
  const showsPlayer = canShowPlayer && displayMode !== 'card'
  const isPosterHosted = !!poster && getEmbedPhase(poster, scopeKey, assetScope) === 'hosted'
  const localPoster = useLocalPoster(src)
  const rename = useFileRename(name, updateAttributes)
  const setDisplayMode = (nextDisplayMode: FileBlockAttrs['displayMode']) => {
    const pos = getPos()
    if (pos === undefined) return
    editor
      .chain()
      .setNodeSelection(pos)
      .updateAttributes('fileBlock', {displayMode: nextDisplayMode})
      .focus(null, {scrollIntoView: false})
      .run()
  }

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
      {isPending && !compact && assetScope === 'Page' ? (
        <FileBlockUpload
          {...fileProps}
          src={src}
          videoAspectRatio={isPlayableVideo && displayMode !== 'card' ? aspectRatio : null}
          onDownload={onDownload}
        />
      ) : showsPlayer ? (
        <FileBlockVideo
          {...fileProps}
          src={src}
          poster={isPosterHosted ? poster : localPoster}
          aspectRatio={aspectRatio}
          onDownload={onDownload}
          onError={() => setFailedSrc(src)}
          onShowAsFile={() => setDisplayMode('card')}
        />
      ) : (
        <FileBlockCard
          {...fileProps}
          isPending={isPending}
          isCompact={compact}
          onDownload={onDownload}
          onShowAsVideo={canShowPlayer ? () => setDisplayMode(null) : undefined}
        />
      )}
    </NodeViewWrapper>
  )
}
