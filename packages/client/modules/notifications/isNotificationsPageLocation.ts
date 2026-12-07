import type {ParsedLocation} from '@tanstack/react-router'
import matchPath from '../../utils/matchPath'

const isNotificationsPageLocation = (
  location: ParsedLocation | undefined,
  pagePath = '/notifications'
): location is ParsedLocation =>
  !!location && !location.maskedLocation && !!matchPath(pagePath, location.pathname)

export default isNotificationsPageLocation
