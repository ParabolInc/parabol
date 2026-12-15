import type {NodeViewProps} from '@tiptap/react'
import {cn} from '../../../ui/cn'
import {FileBlockRow} from './FileBlockRow'
import {uploadingShimmerClassName} from './uploadingShimmerClassName'

interface Props {
  name: string
  size: number
  fileType: string
  isCompact: boolean
  isEditable: boolean
  isPending: boolean
  updateAttributes: NodeViewProps['updateAttributes']
  onDownload: () => void
}

export const FileBlockCard = (props: Props) => {
  const {isCompact, isEditable, isPending, onDownload, ...rowProps} = props
  return (
    <div
      contentEditable={false}
      onClick={onDownload}
      data-uploading={isPending ? '' : undefined}
      className={cn(
        'm-0 block p-0',
        uploadingShimmerClassName,
        isCompact && 'mb-1 w-fit max-w-full'
      )}
    >
      <FileBlockRow
        {...rowProps}
        isCompact={isCompact}
        isEditable={isEditable}
        className={cn(
          'group cursor-pointer rounded-sm bg-surface-raised p-2 transition-colors hover:bg-surface-hover',
          isCompact && 'border border-hairline',
          (!isCompact || isEditable) && 'group-[.ProseMirror-selectednode]:bg-surface-hover'
        )}
      />
    </div>
  )
}
