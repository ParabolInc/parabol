import type {ReactNode} from 'react'
import type {UploadProgress} from '../fileUpload/uploadProgressStore'
import {FileBlockRow} from './FileBlockRow'
import {FileBlockUploadProgress} from './FileBlockUploadProgress'
import type {FileRename} from './useFileRename'

interface Props {
  name: string
  size: number
  fileType: string
  isEditable: boolean
  rename: FileRename
  progress: UploadProgress | undefined
  cancelButton: ReactNode
  onDownload: () => void
}

export const FileBlockUploadCard = (props: Props) => {
  const {progress, cancelButton, onDownload, ...rowProps} = props
  return (
    <div
      contentEditable={false}
      onClick={onDownload}
      className='m-0 block cursor-pointer rounded-sm bg-surface-raised p-2 transition-colors hover:bg-surface-hover group-[.ProseMirror-selectednode]:bg-surface-hover'
    >
      <FileBlockRow {...rowProps} isCompact={false} actions={cancelButton} />
      <FileBlockUploadProgress name={rowProps.name} progress={progress} />
    </div>
  )
}
