import type {HistoryState, ParsedLocation} from '@tanstack/react-router'
import getNotificationsArrivalKey from './getNotificationsArrivalKey'

const keepNotificationsArrival = (state: ParsedLocation['state']): HistoryState => ({
  notificationsArrivalKey: getNotificationsArrivalKey(state)
})

export default keepNotificationsArrival
