import {useNavigate, useRouterState} from '@tanstack/react-router'
import {useEffect, useRef} from 'react'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import getSelectedNotificationId from './getSelectedNotificationId'
import type {InboxNotification} from './useInboxNotifications'

interface Input {
  isWide: boolean
  notifications: readonly InboxNotification[]
}

const useSelectNewestUnreadOnArrival = ({isWide, notifications}: Input) => {
  const navigate = useNavigate()
  const resolvedLocation = useRouterState({select: ({resolvedLocation}) => resolvedLocation})
  const arrivedLocationKeyRef = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (!isWide || resolvedLocation?.pathname !== '/notifications') return
    const locationKey = resolvedLocation.state.__TSR_key ?? null
    if (getSelectedNotificationId(resolvedLocation.searchStr) !== null) return
    if (arrivedLocationKeyRef.current === locationKey) return
    arrivedLocationKeyRef.current = locationKey
    const newestUnreadId = getNewestUnreadNotificationId(notifications)
    if (!newestUnreadId) return
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, notification: newestUnreadId}),
      replace: true
    })
  }, [isWide, resolvedLocation, notifications, navigate])
}

export default useSelectNewestUnreadOnArrival
