import type {ParsedLocation} from '@tanstack/react-router'

const getNotificationsArrivalKey = ({
  notificationsArrivalKey,
  __TSR_key,
  key
}: ParsedLocation['state']) => notificationsArrivalKey ?? __TSR_key ?? key

export default getNotificationsArrivalKey
