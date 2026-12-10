import {type ParsedLocation, useNavigate, useRouterState} from '@tanstack/react-router'
import {useEffect, useRef, useState} from 'react'
import getNewestUnreadNotificationId from './getNewestUnreadNotificationId'
import getNotificationsArrivalKey from './getNotificationsArrivalKey'
import getSelectedNotificationId from './getSelectedNotificationId'
import getSelectedWhatsNewEntryId from './getSelectedWhatsNewEntryId'
import getSelectionSearch from './getSelectionSearch'
import isNotificationsPageLocation from './isNotificationsPageLocation'
import getSelectedSupportThreadId from './support/getSelectedSupportThreadId'
import type {InboxNotification} from './useInboxNotifications'

interface Input {
  isWide: boolean
  notifications: readonly InboxNotification[]
}

const reviewOverBarePage = Symbol('reviewOverBarePage')
type ArrivedLocationKey = string | null | undefined | typeof reviewOverBarePage

const getBarePageLocationKey = (location: ParsedLocation | undefined) => {
  if (!isNotificationsPageLocation(location)) return undefined
  if (getSelectedNotificationId(location.searchStr) !== null) return undefined
  if (getSelectedWhatsNewEntryId(location.searchStr) !== null) return undefined
  if (getSelectedSupportThreadId(location.searchStr) !== null) return undefined
  return getNotificationsArrivalKey(location.state) ?? null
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
  const isReviewOverBarePage = useRouterState({
    select: ({resolvedLocation}) =>
      !!resolvedLocation?.maskedLocation &&
      getBarePageLocationKey({...resolvedLocation, maskedLocation: undefined}) !== undefined
  })
  const arrivedLocationKeyRef = useRef<ArrivedLocationKey>(undefined)
  const [arrivedLocationKey, setArrivedLocationKey] = useState<ArrivedLocationKey>(undefined)
  useEffect(() => {
    if (!isWide) return
    if (isReviewOverBarePage) {
      arrivedLocationKeyRef.current = reviewOverBarePage
      setArrivedLocationKey(reviewOverBarePage)
      return
    }
    if (resolvedBareLocationKey === undefined) return
    if (arrivedLocationKeyRef.current === resolvedBareLocationKey) return
    const isLeavingReview = arrivedLocationKeyRef.current === reviewOverBarePage
    arrivedLocationKeyRef.current = resolvedBareLocationKey
    setArrivedLocationKey(resolvedBareLocationKey)
    if (isLeavingReview) return
    const newestUnreadId = getNewestUnreadNotificationId(notifications)
    if (!newestUnreadId) return
    navigate({
      to: '/notifications',
      search: (prev) => ({
        ...prev,
        ...getSelectionSearch({kind: 'notification', id: newestUnreadId})
      }),
      replace: true
    })
  }, [isWide, isReviewOverBarePage, resolvedBareLocationKey, notifications, navigate])
  return (
    isWide &&
    bareLocationKey !== undefined &&
    arrivedLocationKey !== reviewOverBarePage &&
    bareLocationKey !== arrivedLocationKey
  )
}

export default useSelectNewestUnreadOnArrival
