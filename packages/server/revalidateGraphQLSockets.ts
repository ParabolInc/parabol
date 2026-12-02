import type {Extra} from 'graphql-ws/use/uWebSockets'
import ms from 'ms'
import {activeClients} from './activeClients'
import closeGraphQLSocketWhenIdle from './closeGraphQLSocketWhenIdle'
import refreshSocketTeams from './refreshSocketTeams'
import {Logger} from './utils/Logger'

interface AccessChange {
  userIds: Set<string>
  hasEndedSession: boolean
  changedAt: number
}

// a socket joins activeClients at connection_init, which graphql-ws waits 3 seconds for
const CONNECT_WINDOW = ms('10s')
const recentChanges = new Set<AccessChange>()

// A socket's token can't tell whether its session ended, because AuthTokenPayload gives the socket a new jti.
// So the socket reconnects, and the upgrade checks the cookie its browser has now
const revalidateSockets = async (sockets: Extra[], hasEndedSession: boolean) => {
  if (sockets.length === 0) return
  if (!hasEndedSession) {
    await Promise.all(sockets.map(refreshSocketTeams))
    return
  }
  // by then the tab that signed out has closed its own socket, and the others have heard why their session ended
  setTimeout(() => {
    sockets.forEach((extra) => {
      closeGraphQLSocketWhenIdle(extra, 'Session changed').catch(Logger.error)
    })
  }, 1000)
}

export const revalidateGraphQLSockets = async (userIds: string[], hasEndedSession: boolean) => {
  if (userIds.length === 0) return
  const change = {userIds: new Set(userIds), hasEndedSession, changedAt: performance.now()}
  recentChanges.add(change)
  setTimeout(() => recentChanges.delete(change), CONNECT_WINDOW).unref()
  const sockets = [...activeClients].filter(({viewerId}) => change.userIds.has(viewerId))
  await revalidateSockets(sockets, hasEndedSession)
}

// a socket that started its upgrade before a change but connected after it wasn't in activeClients when it happened
export const revalidateNewGraphQLSocket = async (extra: Extra) => {
  const missedChanges = [...recentChanges].filter(
    ({userIds, changedAt}) =>
      userIds.has(extra.viewerId) && changedAt >= extra.socket.upgradeStartedAt
  )
  if (missedChanges.length === 0) return
  const hasEndedSession = missedChanges.some((change) => change.hasEndedSession)
  await revalidateSockets([extra], hasEndedSession)
}
