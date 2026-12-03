import {Link} from '@tanstack/react-router'
import type {useIsActivitiesEnabled_viewer$key} from '../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import EmptyState from '../../components/EmptyState'
import useIsActivitiesEnabled from '../../hooks/useIsActivitiesEnabled'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import getMeetingsNavLabel from '../activities/getMeetingsNavLabel'

interface Props {
  viewerRef: useIsActivitiesEnabled_viewer$key
}

const NotificationsCaughtUp = ({viewerRef}: Props) => {
  const isActivitiesEnabled = useIsActivitiesEnabled(viewerRef)
  return (
    <EmptyState className='items-center text-center'>
      <h2 className='m-0 font-semibold text-fg-primary text-lg leading-6'>You’re all caught up</h2>
      <p className='m-0 mt-1 max-w-80 text-fg-secondary text-sm leading-5'>
        Nothing new since you last looked. Pick anything on the left to see it again.
      </p>
      <Button asChild variant='outline' size='md' className={cn('mt-4', focusOutlineClassName)}>
        <Link to='/meetings'>Go to {getMeetingsNavLabel(isActivitiesEnabled)}</Link>
      </Button>
    </EmptyState>
  )
}

export default NotificationsCaughtUp
