import type {ReactNode} from 'react'
import {cn} from '../../../ui/cn'
import type {UploadProgress} from '../fileUpload/uploadProgressStore'
import {FileBlockRow} from './FileBlockRow'
import {FileBlockUploadProgress} from './FileBlockUploadProgress'
import type {FileRename} from './useFileRename'

interface Props {
  aspectRatio: number
  name: string
  size: number
  fileType: string
  isEditable: boolean
  rename: FileRename
  progress: UploadProgress | undefined
  cancelButton: ReactNode
}

const MEDIA_CLASS_NAME =
  'block aspect-[auto_16/9] max-h-[70vh] w-full bg-surface-well object-contain'

export const FileBlockVideoUpload = (props: Props) => {
  const {aspectRatio, progress, cancelButton, ...rowProps} = props
  const mediaStyle = {aspectRatio: `auto ${aspectRatio}`}
  const frameSrc = progress?.frameSrc
  return (
    <div
      contentEditable={false}
      className={cn(
        'overflow-hidden rounded-md border border-hairline bg-surface-raised',
        rowProps.isEditable &&
          'group-[.ProseMirror-selectednode]:ring-2 group-[.ProseMirror-selectednode]:ring-accent'
      )}
    >
      {frameSrc ? (
        <img src={frameSrc} alt='' style={mediaStyle} className={MEDIA_CLASS_NAME} />
      ) : (
        <div style={mediaStyle} className={MEDIA_CLASS_NAME} />
      )}
      <div className='p-2'>
        <FileBlockRow {...rowProps} isCompact={false} actions={cancelButton} />
        <FileBlockUploadProgress name={rowProps.name} progress={progress} />
      </div>
    </div>
  )
}
