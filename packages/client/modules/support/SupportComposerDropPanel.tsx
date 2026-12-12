import {Image as ImageIcon} from '~/ui/icons'
import {MAX_IMAGE_SIZE} from '../../utils/constants'

interface Props {
  imageCount: number
}

const SupportComposerDropPanel = ({imageCount}: Props) => (
  <div className='pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-md bg-surface-input'>
    <div className='flex h-full items-center justify-center gap-2 rounded-md border-2 border-accent border-dashed bg-accent/10 px-3'>
      <ImageIcon className='size-5 shrink-0 text-accent-strong' />
      <div className='flex flex-col text-left'>
        <span className='font-semibold text-fg-primary text-sm'>
          {imageCount === 1 ? 'Drop to add the image' : 'Drop to add images'}
        </span>
        <span className='text-fg-secondary text-xs'>
          Images up to {MAX_IMAGE_SIZE / 1_000_000} MB
        </span>
      </div>
    </div>
  </div>
)

export default SupportComposerDropPanel
