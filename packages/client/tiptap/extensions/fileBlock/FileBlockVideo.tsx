import {FileDownloadOutlined as DownloadIcon} from '~/ui/icons'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'
import {FileBlockRow} from './FileBlockRow'
import type {FileRename} from './useFileRename'

interface Props {
  src: string
  poster?: string
  aspectRatio: number | null | undefined
  name: string
  size: number
  fileType: string
  isEditable: boolean
  rename: FileRename
  onDownload: () => void
  onError: () => void
  onShowAsFile: () => void
}

export const FileBlockVideo = (props: Props) => {
  const {src, poster, aspectRatio, isEditable, onDownload, onError, ...rowProps} = props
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
        poster={poster}
        style={aspectRatio ? {aspectRatio: `auto ${aspectRatio}`} : undefined}
        aria-label={rowProps.name}
        controls
        preload='metadata'
        playsInline
        onError={onError}
        className='block aspect-[auto_16/9] max-h-[70vh] w-full bg-surface-well print:hidden'
      />
      <FileBlockRow
        {...rowProps}
        isCompact={false}
        isEditable={isEditable}
        className='p-2'
        actions={
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                shape='icon'
                aria-label='Download'
                onClick={onDownload}
                className='p-1 text-fg-secondary hover:bg-surface-hover hover:text-fg-primary'
              >
                <DownloadIcon className='size-5' />
              </Button>
            </TooltipTrigger>
            <TooltipContent side='bottom'>Download</TooltipContent>
          </Tooltip>
        }
      />
    </div>
  )
}
