import {useRouterState} from '@tanstack/react-router'
import isNotificationsPageLocation from './isNotificationsPageLocation'

const useNotificationsSearchStr = (pagePath = '/notifications') =>
  useRouterState({
    select: ({location, resolvedLocation}) =>
      (isNotificationsPageLocation(location, pagePath) ? location : resolvedLocation)?.searchStr ??
      ''
  })

export default useNotificationsSearchStr
