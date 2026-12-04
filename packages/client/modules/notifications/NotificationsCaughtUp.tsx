import {Link} from '@tanstack/react-router'
import type {useIsActivitiesEnabled_viewer$key} from '../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import useIsActivitiesEnabled from '../../hooks/useIsActivitiesEnabled'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import getMeetingsNavLabel from '../activities/getMeetingsNavLabel'
import NotificationsEmptyPane from './NotificationsEmptyPane'

interface Props {
  viewerRef: useIsActivitiesEnabled_viewer$key
}

const NotificationsCaughtUp = ({viewerRef}: Props) => {
  const isActivitiesEnabled = useIsActivitiesEnabled(viewerRef)
  return (
    <NotificationsEmptyPane
      title='You’re all caught up'
      message='Nothing new since you last looked. Pick anything on the left to see it again.'
    >
      <Button asChild variant='outline' size='md' className={cn('mt-4', focusOutlineClassName)}>
        <Link to='/meetings'>Go to {getMeetingsNavLabel(isActivitiesEnabled)}</Link>
      </Button>
    </NotificationsEmptyPane>
  )
}

export default NotificationsCaughtUp
