import {useCallback, useSyncExternalStore} from 'react'
import {
  type FeatureLaunchId,
  isFeatureLaunchLive,
  markFeatureLaunchSeen,
  subscribeToFeatureLaunches
} from '../utils/featureLaunches'
import useHighlightStatus from './useHighlightStatus'

export type {FeatureLaunchStatus} from './useHighlightStatus'

const useFeatureLaunch = (id: FeatureLaunchId, isEligible = true) => {
  const isLive = useSyncExternalStore(
    subscribeToFeatureLaunches,
    () => isEligible && isFeatureLaunchLive(id, new Date())
  )
  const status = useHighlightStatus(isLive)
  const dismiss = useCallback(() => markFeatureLaunchSeen(id), [id])
  return [status, dismiss] as const
}

export default useFeatureLaunch
