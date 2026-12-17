import {FileBlockUploadCancel} from './FileBlockUploadCancel'
import {FileBlockUploadCard} from './FileBlockUploadCard'
import {FileBlockVideoUpload} from './FileBlockVideoUpload'
import type {FileRename} from './useFileRename'
import {useUploadProgress} from './useUploadProgress'

interface Props {
  src: string
  videoAspectRatio: number | null | undefined
  name: string
  size: number
  fileType: string
  isEditable: boolean
  rename: FileRename
  onDownload: () => void
}

export const FileBlockUpload = (props: Props) => {
  const {src, videoAspectRatio, onDownload, ...fileProps} = props
  const progress = useUploadProgress(src)
  const cancelButton = progress && (
    <FileBlockUploadCancel
      isFinishing={progress.phase === 'finishing'}
      onCancel={progress.cancel}
    />
  )
  return videoAspectRatio ? (
    <FileBlockVideoUpload
      {...fileProps}
      aspectRatio={videoAspectRatio}
      progress={progress}
      cancelButton={cancelButton}
    />
  ) : (
    <FileBlockUploadCard
      {...fileProps}
      progress={progress}
      cancelButton={cancelButton}
      onDownload={onDownload}
    />
  )
}
