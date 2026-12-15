import anonymousAvatar from '../../styles/theme/images/anonymous-avatar.svg'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'

interface Props {
  comment: string
  isFocused: boolean
}

const DemoHealthComment = ({comment, isFocused}: Props) => (
  <div
    className={cn(
      'mt-6 rounded-lg border border-hairline-field bg-surface-input',
      isFocused && 'border-accent'
    )}
  >
    <div className='p-3'>
      <div className='min-h-[2lh] text-fg-primary'>
        {comment || <span className='text-fg-muted'>Add an optional comment</span>}
      </div>
    </div>
    <div className={cn('flex items-center justify-end px-2 pb-2', !comment && 'invisible')}>
      <Button
        asChild
        variant='ghost'
        size='sm'
        className='cursor-default gap-2 font-semibold text-fg-secondary'
      >
        <span>
          <img className='size-5 rounded-full' src={anonymousAvatar} alt='' />
          Anonymize
        </span>
      </Button>
    </div>
  </div>
)

export default DemoHealthComment
