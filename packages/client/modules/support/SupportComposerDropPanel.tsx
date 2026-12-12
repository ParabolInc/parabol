import {AttachFile, Image as ImageIcon} from '~/ui/icons'
import type {TierEnum} from '../../__generated__/useTipTapPageEditor_viewer.graphql'
import {MAX_FILE_SIZE_FREE, MAX_FILE_SIZE_PAID, MAX_IMAGE_SIZE} from '../../utils/constants'

interface Props {
  imageCount: number
  hasOtherFiles: boolean
  highestTier: TierEnum
}

const toMegabytes = (bytes: number) => bytes / 1_000_000

const SupportComposerDropPanel = ({imageCount, hasOtherFiles, highestTier}: Props) => {
  const maxFileSize = highestTier === 'starter' ? MAX_FILE_SIZE_FREE : MAX_FILE_SIZE_PAID
  const Icon = hasOtherFiles ? AttachFile : ImageIcon
  const title = hasOtherFiles
    ? 'Drop to attach'
    : imageCount === 1
      ? 'Drop to add the image'
      : 'Drop to add images'
  const imageLimit = `Images up to ${toMegabytes(MAX_IMAGE_SIZE)} MB`
  return (
    <div className='pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-md bg-surface-input'>
      <div className='flex h-full items-center justify-center gap-2 rounded-md border-2 border-accent border-dashed bg-accent/10 px-3'>
        <Icon className='size-5 shrink-0 text-accent-strong' />
        <div className='flex flex-col text-left'>
          <span className='font-semibold text-fg-primary text-sm'>{title}</span>
          <span className='text-fg-secondary text-xs'>
            {hasOtherFiles
              ? `${imageLimit}, other files up to ${toMegabytes(maxFileSize)} MB`
              : imageLimit}
          </span>
        </div>
      </div>
    </div>
  )
}

export default SupportComposerDropPanel
