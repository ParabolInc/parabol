import {Link} from '@tanstack/react-router'
import {Button} from '../../ui/Button/Button'
import focusOutlineClassName from '../../ui/focusOutlineClassName'
import Schedule from '../../ui/icons/Schedule'
import ActivitiesCallout from './ActivitiesCallout'
import type {IdleNudgeCounts} from './getActivitiesNow'
import getIdleNudgeCopy from './getIdleNudgeCopy'

interface Props {
  idleNudgeCounts: IdleNudgeCounts
}

const IdleNudge = (props: Props) => {
  const {idleNudgeCounts} = props
  const {title, body} = getIdleNudgeCopy(idleNudgeCounts)
  return (
    <ActivitiesCallout
      tone='warning'
      icon={Schedule}
      title={title}
      body={body}
      action={
        <Button asChild variant='dialogPrimary' size='md' className={focusOutlineClassName}>
          <Link to='/meetings/idle' search={true}>
            Review and end
          </Link>
        </Button>
      }
    />
  )
}

export default IdleNudge
