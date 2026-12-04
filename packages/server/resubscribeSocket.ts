import type {Extra} from 'graphql-ws/use/uWebSockets'
import {Logger} from './utils/Logger'

// Restarts every subscription on the socket, so each one checks the socket's current token.
// The wait lets other payloads reach the client first, and lets a subscription that was still starting with the old
// token start listening, so that it gets restarted too
const resubscribeSocket = (extra: Extra) => {
  setTimeout(() => {
    if (extra.socket.closed) return
    const iterators = [...extra.eventIterators]
    Object.values(extra.resubscribe).forEach((resubscribe) => {
      resubscribe().catch(Logger.error)
    })
    // graphql-ws loses track of a subscription that a client completes as it starts and then reuses the id of
    iterators.forEach((iterator) => iterator.return())
  }, 1000)
}

export default resubscribeSocket
