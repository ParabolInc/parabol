import {cn} from '../../ui/cn'
import {ArrowUpward} from '../../ui/icons'

interface Props {
  typed: string
  isTyping: boolean
}

// the "Share your thoughts" card at the top of a Reflect column
const DemoReflectionEditor = ({typed, isTyping}: Props) => (
  <div className='relative mb-3 w-74 rounded-card bg-surface-card py-2 shadow-[var(--shadow-card)]'>
    <div className={cn('min-h-5 px-4 text-sm leading-5', !isTyping && 'text-fg-muted')}>
      {isTyping ? typed : 'Share your thoughts'}
      {isTyping && <span className='ml-px inline-block h-4 w-px animate-pulse bg-fg-primary' />}
    </div>
    <span
      className={cn(
        'absolute right-2 bottom-1.5 flex size-6 items-center justify-center rounded-md bg-accent text-white transition-opacity',
        !isTyping && 'opacity-0'
      )}
    >
      <ArrowUpward className='text-xl' />
    </span>
  </div>
)

export default DemoReflectionEditor
