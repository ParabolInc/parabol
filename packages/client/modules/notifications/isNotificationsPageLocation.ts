import type {ParsedLocation} from '@tanstack/react-router'
import matchPath from '../../utils/matchPath'

const isNotificationsPageLocation = (
  location: ParsedLocation | undefined
): location is ParsedLocation =>
  !!location && !location.maskedLocation && !!matchPath('/notifications', location.pathname)

export default isNotificationsPageLocation
