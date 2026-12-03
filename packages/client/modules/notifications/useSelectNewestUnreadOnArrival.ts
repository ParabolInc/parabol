import {useLocation, useNavigate} from '@tanstack/react-router'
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
  const locationKey = useLocation({select: ({state}) => state.__TSR_key ?? null})
  const arrivedLocationKeyRef = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (!isWide || selectedId !== null || arrivedLocationKeyRef.current === locationKey) return
    arrivedLocationKeyRef.current = locationKey
    const newestUnreadId = getNewestUnreadNotificationId(notifications)
    if (!newestUnreadId) return
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, notification: newestUnreadId}),
      replace: true
    })
  }, [isWide, selectedId, locationKey, notifications, navigate])
}

export default useSelectNewestUnreadOnArrival
