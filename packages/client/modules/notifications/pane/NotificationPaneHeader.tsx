import {useEffect, useRef} from 'react'
import useBreakpoint from '../../../hooks/useBreakpoint'
import {Breakpoint} from '../../../types/constEnums'
import relativeDate from '../../../utils/date/relativeDate'
import type {NotificationContent} from '../content/NotificationContent'
import NotificationAvatar from '../NotificationAvatar'

interface Props {
  content: NotificationContent
  createdAt: string
  now: number
}

const NotificationPaneHeader = ({content, createdAt, now}: Props) => {
  const {avatar, message, place} = content
  const time = relativeDate(createdAt, {now: new Date(now)})
  const isWide = useBreakpoint(Breakpoint.SIDEBAR_LEFT)
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!isWide) headingRef.current?.focus()
  }, [])
  return (
    <div className='flex items-start gap-4'>
      <NotificationAvatar source={avatar} className='size-10' />
      <div className='min-w-0 flex-1'>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className='wrap-break-word m-0 font-normal text-fg-primary text-lg leading-6 outline-none'
        >
          {message}
        </h2>
        <p className='wrap-break-word mt-0.5 mb-0 text-fg-secondary text-sm'>
          {place ? `${place} · ${time}` : time}
        </p>
      </div>
    </div>
  )
}

export default NotificationPaneHeader
