import type {NodeViewProps} from '@tiptap/react'
import {useState} from 'react'
import {FileDownloadOutlined as DownloadIcon} from '~/ui/icons'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'
import {FileBlockRow} from './FileBlockRow'
import {uploadingShimmerClassName} from './uploadingShimmerClassName'

interface Props {
  src: string
  name: string
  size: number
  fileType: string
  isEditable: boolean
  isPending: boolean
  updateAttributes: NodeViewProps['updateAttributes']
  onDownload: () => void
  onError: () => void
}

export const FileBlockVideo = (props: Props) => {
  const {src, isEditable, isPending, onDownload, onError, ...rowProps} = props
  const [aspectRatio, setAspectRatio] = useState(16 / 9)
  return (
    <div
      contentEditable={false}
      className={cn(
        'overflow-hidden rounded-md border border-hairline bg-surface-raised',
        isEditable &&
          'group-[.ProseMirror-selectednode]:ring-2 group-[.ProseMirror-selectednode]:ring-accent'
      )}
    >
      <video
        src={src}
        controls
        preload='metadata'
        playsInline
        onError={onError}
        onLoadedMetadata={(e) => {
          const {videoWidth, videoHeight} = e.currentTarget
          if (videoWidth && videoHeight) setAspectRatio(videoWidth / videoHeight)
        }}
        style={{aspectRatio}}
        className='block max-h-[70vh] w-full bg-surface-well print:hidden'
      />
      <div data-uploading={isPending ? '' : undefined} className={uploadingShimmerClassName}>
        <FileBlockRow
          {...rowProps}
          isCompact={false}
          isEditable={isEditable}
          className='p-2'
          actions={
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant='flat'
                  shape='icon'
                  aria-label='Download'
                  onClick={onDownload}
                  className='p-1 text-fg-secondary hover:text-fg-primary'
                >
                  <DownloadIcon className='size-5' />
                </Button>
              </TooltipTrigger>
              <TooltipContent side='bottom'>Download</TooltipContent>
            </Tooltip>
          }
        />
      </div>
    </div>
  )
}
