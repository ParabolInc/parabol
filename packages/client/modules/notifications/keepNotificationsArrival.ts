import type {HistoryState, ParsedLocation} from '@tanstack/react-router'

const keepNotificationsArrival = ({
  notificationsArrivalKey,
  __TSR_key
}: ParsedLocation['state']): HistoryState => ({
  notificationsArrivalKey: notificationsArrivalKey ?? __TSR_key
})

export default keepNotificationsArrival
