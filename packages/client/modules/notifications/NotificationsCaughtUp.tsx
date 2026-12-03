import {Link} from '@tanstack/react-router'
import EmptyStateIllustration from '../../components/EmptyStateIllustration'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'

const NotificationsCaughtUp = () => (
  <div className='m-auto flex min-h-0 flex-col items-center px-6 py-3 text-center'>
    <EmptyStateIllustration />
    <h2 className='m-0 font-semibold text-fg-primary text-lg leading-6'>You’re all caught up</h2>
    <p className='m-0 mt-1 max-w-80 text-fg-secondary text-sm leading-5'>
      Nothing new since you last looked. Pick anything on the left to see it again.
    </p>
    <Button asChild variant='outline' size='md' className={cn('mt-4', focusOutlineClassName)}>
      <Link to='/meetings'>Go to Activities</Link>
    </Button>
  </div>
)

export default NotificationsCaughtUp
