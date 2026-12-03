import {useNavigate} from '@tanstack/react-router'
import {useEffect, useRef} from 'react'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import type {InboxNotification} from './useInboxNotifications'

interface Input {
  isWide: boolean
  selectedId: string | null
  notifications: readonly InboxNotification[]
}

const useSelectNewestUnreadOnArrival = ({isWide, selectedId, notifications}: Input) => {
  const navigate = useNavigate()
  const hasArrivedRef = useRef(false)
  useEffect(() => {
    if (hasArrivedRef.current || !isWide || selectedId !== null) return
    hasArrivedRef.current = true
    const newestUnreadId = getNewestUnreadNotificationId(notifications)
    if (!newestUnreadId) return
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, notification: newestUnreadId}),
      replace: true
    })
  }, [isWide, selectedId, notifications, navigate])
}

export default useSelectNewestUnreadOnArrival
