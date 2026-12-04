import {type ParsedLocation, trimPathRight} from '@tanstack/react-router'

const isNotificationsPageLocation = (
  location: ParsedLocation | undefined
): location is ParsedLocation =>
  !!location && !location.maskedLocation && trimPathRight(location.pathname) === '/notifications'

export default isNotificationsPageLocation
