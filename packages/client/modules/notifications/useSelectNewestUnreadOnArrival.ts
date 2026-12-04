import {type ParsedLocation, useNavigate, useRouterState} from '@tanstack/react-router'
import {useEffect, useRef, useState} from 'react'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import getSelectedNotificationId from './getSelectedNotificationId'
import isNotificationsPageLocation from './isNotificationsPageLocation'
import type {InboxNotification} from './useInboxNotifications'

interface Input {
  isWide: boolean
  notifications: readonly InboxNotification[]
}

const getBarePageLocationKey = (location: ParsedLocation | undefined) => {
  if (!isNotificationsPageLocation(location)) return undefined
  if (getSelectedNotificationId(location.searchStr) !== null) return undefined
  return location.state.__TSR_key ?? null
}

const useSelectNewestUnreadOnArrival = ({isWide, notifications}: Input) => {
  const navigate = useNavigate()
  const bareLocationKey = useRouterState({
    select: ({location}) => getBarePageLocationKey(location)
  })
  const resolvedBareLocationKey = useRouterState({
    select: ({location, resolvedLocation}) =>
      isNotificationsPageLocation(location) ? getBarePageLocationKey(resolvedLocation) : undefined
  })
  const arrivedLocationKeyRef = useRef<string | null | undefined>(undefined)
  const [arrivedLocationKey, setArrivedLocationKey] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (!isWide || resolvedBareLocationKey === undefined) return
    if (arrivedLocationKeyRef.current === resolvedBareLocationKey) return
    arrivedLocationKeyRef.current = resolvedBareLocationKey
    setArrivedLocationKey(resolvedBareLocationKey)
    const newestUnreadId = getNewestUnreadNotificationId(notifications)
    if (!newestUnreadId) return
    navigate({
      to: '/notifications',
      search: (prev) => ({...prev, notification: newestUnreadId}),
      replace: true
    })
  }, [isWide, resolvedBareLocationKey, notifications, navigate])
  return isWide && bareLocationKey !== undefined && bareLocationKey !== arrivedLocationKey
}

export default useSelectNewestUnreadOnArrival
