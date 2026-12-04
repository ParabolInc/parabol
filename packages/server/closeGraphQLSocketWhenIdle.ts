import type {Extra} from 'graphql-ws/use/uWebSockets'
import {activeClients} from './activeClients'
import socketDrainSchedule from './socketDrainSchedule'

// Service Restart: the client reconnects at once, and the load balancer may send it to another server
export const SERVICE_RESTART = 1012

// A query or mutation holds a dataloader until it completes. Closing under one would leave the client to send it
// again on its next socket, and a mutation the server already ran would then run twice
const isIdle = (extra: Extra) => Object.keys(extra.dataLoaders).length === 0

const closeGraphQLSocketWhenIdle = async (extra: Extra, reason: string) => {
  const giveUpAt = Date.now() + socketDrainSchedule.maxWaitForIdle
  while (!isIdle(extra) && Date.now() < giveUpAt) {
    await new Promise<void>((resolve) => {
      extra.onIdle = resolve
      setTimeout(resolve, giveUpAt - Date.now())
    })
  }
  extra.onIdle = undefined
  if (activeClients.has(extra)) extra.socket.end(SERVICE_RESTART, reason)
}

export default closeGraphQLSocketWhenIdle
