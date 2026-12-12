import * as Popover from '@radix-ui/react-popover'
import {type Editor} from '@tiptap/react'
import {useRef} from 'react'
import {
  AspectRatio as AspectRatioIcon,
  DeleteOutlined as DeleteIcon,
  FileDownloadOutlined as DownloadIcon,
  FormatAlignCenter as FormatAlignCenterIcon,
  FormatAlignLeft as FormatAlignLeftIcon,
  FormatAlignRight as FormatAlignRightIcon,
  ImageSearch as ImageSearchIcon,
  OpenInFull as OpenInFullIcon
} from '~/ui/icons'
import {Tooltip} from '../../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../../ui/Tooltip/TooltipTrigger'
import {BubbleMenuButton} from './BubbleMenuButton'
import {downloadImage} from './downloadImage'
import useBubbleMenuKeyboard from './useBubbleMenuKeyboard'

interface Props {
  editor: Editor
  updateAttributes: (attributes: Record<string, any>) => void
  align: 'left' | 'right' | 'center'
  width: number
  isFullWidth: boolean
  isOpen: boolean
  onExpand: () => void
  isCompact?: boolean
}

const Divider = () => <div className='mx-1 h-4 w-px bg-hairline' />
const alignButtons = [
  {name: 'left', Icon: FormatAlignLeftIcon},
  {name: 'center', Icon: FormatAlignCenterIcon},
  {name: 'right', Icon: FormatAlignRightIcon}
]

export const ImageBlockBubbleMenu = (props: Props) => {
  const {align, width, updateAttributes, isFullWidth, editor, isOpen, onExpand, isCompact} = props
  const fileInputRef = useRef<HTMLInputElement>(null)
  const {menuRef, onKeyDown} = useBubbleMenuKeyboard(editor, isOpen && !!isCompact)

  const handleUpload = async (file: File) => {
    editor.storage.fileUpload.onUpload(file, editor, 'image')
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleUpload(file)
    // reset
    e.target.value = ''
  }

  const downloadButton = (
    <BubbleMenuButton
      onClick={() => {
        const src = editor.getAttributes('imageBlock').src
        if (src) downloadImage(src)
      }}
      Icon={DownloadIcon}
      title='Download'
    />
  )
  const replaceButton = (
    <BubbleMenuButton
      onClick={() => fileInputRef.current?.click()}
      Icon={ImageSearchIcon}
      title='Replace image'
    />
  )

  return (
    <Popover.Root open={isOpen}>
      <Popover.Anchor className='pointer-events-none absolute top-0 h-full w-full' />
      <Popover.Portal>
        <Popover.Content
          className='fade-in zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 z-10 flex animate-in items-center rounded-sm border border-hairline border-solid bg-surface-card p-[3px] shadow-sm'
          sideOffset={8}
          side='top'
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          ref={menuRef}
          role={isCompact ? 'toolbar' : undefined}
          aria-label={isCompact ? 'Image' : undefined}
          onKeyDown={onKeyDown}
        >
          {!isCompact && (
            <>
              <BubbleMenuButton onClick={onExpand} Icon={OpenInFullIcon} title='Expand · Space' />

              <Divider />

              {/* Align Controls */}
              <div className='flex rounded-sm'>
                {alignButtons.map(({name, Icon}) => (
                  <BubbleMenuButton
                    key={name}
                    onClick={() => updateAttributes({align: name})}
                    isActive={align === name}
                    Icon={Icon}
                    title={`Align ${name}`}
                  />
                ))}
              </div>

              <Divider />

              {/* Full Width */}
              <BubbleMenuButton
                onClick={() => updateAttributes({isFullWidth: !isFullWidth})}
                isActive={isFullWidth}
                Icon={AspectRatioIcon}
                title='Full width'
              />

              <Divider />

              {/* Dimensions */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className='flex cursor-default items-center justify-center px-2 font-mono text-fg-muted text-xs'>
                    {isFullWidth ? '100%' : width ? `${Math.round(width)}px` : 'Auto'}
                  </span>
                </TooltipTrigger>
                <TooltipContent>Width</TooltipContent>
              </Tooltip>

              <Divider />
            </>
          )}
          {!isCompact && downloadButton}
          {replaceButton}
          {isCompact && downloadButton}
          <input
            type='file'
            ref={fileInputRef}
            className='hidden'
            accept='image/*'
            onChange={onFileChange}
          />

          {/* Delete */}
          <BubbleMenuButton
            onClick={() => editor.chain().focus().deleteSelection().run()}
            Icon={DeleteIcon}
            title='Delete image'
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
