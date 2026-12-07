import {useRouterState} from '@tanstack/react-router'
import isNotificationsPageLocation from './isNotificationsPageLocation'

const useNotificationsSearchStr = () =>
  useRouterState({
    select: ({location, resolvedLocation}) =>
      (isNotificationsPageLocation(location) ? location : resolvedLocation)?.searchStr ?? ''
  })

export default useNotificationsSearchStr
