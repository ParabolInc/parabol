import {Link} from '@tanstack/react-router'
import {useEffect, useRef} from 'react'
import accentTextLinkClassName from '../../ui/accentTextLinkClassName'
import ArrowForward from '../../ui/icons/ArrowForward'
import CheckCircle from '../../ui/icons/CheckCircle'
import Warning from '../../ui/icons/Warning'
import ActivitiesCallout from './ActivitiesCallout'
import getIdleEndedBannerCopy from './getIdleEndedBannerCopy'
import type {IdleEndResult} from './idleEndRun'

interface Props {
  idleEndResult: IdleEndResult
  onDismiss: () => void
}

const IdleEndedBanner = (props: Props) => {
  const {idleEndResult, onDismiss} = props
  const {failedMeetings} = idleEndResult
  const {title, body} = getIdleEndedBannerCopy(idleEndResult)
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    titleRef.current?.focus()
  }, [])
  const hasFailures = failedMeetings.length > 0
  return (
    <ActivitiesCallout
      tone={hasFailures ? 'warning' : 'tip'}
      icon={hasFailures ? Warning : CheckCircle}
      title={title}
      body={body}
      titleRef={titleRef}
      onDismiss={onDismiss}
      action={
        hasFailures && (
          <Link
            to='/meetings/idle'
            search={true}
            state={{idleRetryMeetingIds: failedMeetings.map(({id}) => id)}}
            className={accentTextLinkClassName}
          >
            Try again
            <ArrowForward className='text-base' />
          </Link>
        )
      }
    />
  )
}

export default IdleEndedBanner
