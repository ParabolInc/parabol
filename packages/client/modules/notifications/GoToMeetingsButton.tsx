import {Link} from '@tanstack/react-router'
import type {useIsActivitiesEnabled_viewer$key} from '../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import useIsActivitiesEnabled from '../../hooks/useIsActivitiesEnabled'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import getMeetingsNavLabel from '../activities/getMeetingsNavLabel'

interface Props {
  viewerRef: useIsActivitiesEnabled_viewer$key
  className?: string
}

const GoToMeetingsButton = ({viewerRef, className}: Props) => {
  const isActivitiesEnabled = useIsActivitiesEnabled(viewerRef)
  return (
    <Button asChild variant='outline' size='md' className={cn(className, focusOutlineClassName)}>
      <Link to='/meetings'>Go to {getMeetingsNavLabel(isActivitiesEnabled)}</Link>
    </Button>
  )
}

export default GoToMeetingsButton
