import {
  type afterLoadDocumentPayload,
  type afterUnloadDocumentPayload,
  type Connection,
  type connectedPayload,
  type Document,
  type Extension
} from '@hocuspocus/server'
import {unpack} from 'msgpackr'
import {SubscriptionChannel} from '../../../client/types/constEnums'
import {activeYjsSockets} from '../../activeClients'
import closeEndedSessionSockets from '../../closeEndedSessionSockets'
import {SERVICE_RESTART} from '../../closeGraphQLSocketWhenIdle'
import {revalidateGraphQLSockets} from '../../revalidateGraphQLSockets'
import {CipherId} from '../CipherId'
import {Logger} from '../Logger'
import publish from '../publish'
import type {PublicPageNotificationPayload} from '../publishPageNotification'
import RedisInstance from '../RedisInstance'
import {getMeetingTeamId, isActiveTeamMember} from './authenticateYjsConnection'
import {getPageConnectionAccess} from './getPageConnectionAccess'
import {isYjsSessionLive} from './isYjsSessionLive'
import {YJS_REVALIDATE_CHANNEL, type YjsRevalidation} from './revalidateYjsConnections'

type AccessCheck = (connection: Connection) => Promise<boolean>

const closeIfRevoked = async (connection: Connection, hasAccess: AccessCheck) => {
  const {userId, iat, auth_time, exp, jti, connectedAt} = connection.context
  const isLive =
    !userId || (await isYjsSessionLive({userId, iat, auth_time, exp, jti, connectedAt}))
  if (!isLive || !(await hasAccess(connection))) {
    connection.close({code: 4403, reason: 'AccessChanged'})
  }
}

const closeRevokedConnections = (
  document: Document,
  isAffected: (connection: Connection) => boolean,
  hasAccess: AccessCheck
) =>
  Promise.all(
    document
      .getConnections()
      .filter(isAffected)
      .map((connection) => closeIfRevoked(connection, hasAccess))
  )

const hasPageAccess =
  (pageId: number): AccessCheck =>
  async (connection) => {
    const access = await getPageConnectionAccess(pageId, connection.context.userId)
    return access?.readOnly === connection.readOnly
  }

const hasMeetingAccess =
  (meetingId: string): AccessCheck =>
  (connection) =>
    getMeetingTeamId(meetingId)
      .then((teamId) => isActiveTeamMember(teamId, connection.context.userId))
      .catch(() => false)

export class RedisPublisher implements Extension {
  priority = 1001

  sub: RedisInstance

  documentConnections = new Map<string, Document>()

  meetingDocuments = new Map<string, Document>()

  revalidationCount = 0

  public constructor() {
    this.sub = new RedisInstance('publicPage_sub')
    this.sub.subscribe(YJS_REVALIDATE_CHANNEL).catch(Logger.error)
    this.sub.on('messageBuffer', async (channel, message) => {
      try {
        const channelName = channel.toString()
        if (channelName === YJS_REVALIDATE_CHANNEL) {
          const revalidation = JSON.parse(message.toString()) as YjsRevalidation
          this.revalidationCount++
          await Promise.all([
            this.revalidate(revalidation),
            closeEndedSessionSockets(revalidation.userIds)
          ])
          return
        }
        const document = this.documentConnections.get(channelName)
        if (!document) return
        const payload = unpack(message) as PublicPageNotificationPayload<'UpdatePageAccessPayload'>
        const {data, subOptions, type, userIdsToIgnore} = payload
        document.getConnections().forEach((connection) => {
          const userId = connection.context.userId as string | undefined
          if (!userId || userIdsToIgnore.includes(userId)) return
          publish(SubscriptionChannel.NOTIFICATION, userId, type, data, subOptions)
        })
      } catch (e) {
        Logger.error(e)
      }
    })
  }

  private async revalidate({pageIds, userIds, hasEndedSession}: YjsRevalidation) {
    const graphQLSocketChecks = revalidateGraphQLSockets(userIds, !!hasEndedSession)
    // A refreshed token stays live on a socket opened before the refresh, so the checks below miss a session that
    // signed out after one. Each socket reconnects with the cookie its browser has now
    if (hasEndedSession) {
      const userIdSet = new Set(userIds)
      Array.from(activeYjsSockets).forEach((socket) => {
        const {userId} = socket.getUserData()
        if (userId && userIdSet.has(userId)) socket.end(SERVICE_RESTART, 'Session changed')
      })
    }
    const pageChecks = Array.from(this.documentConnections, ([channelName, document]) => {
      const pageId = Number(channelName.split(':')[1])
      const isTargetPage = pageIds.includes(pageId)
      return closeRevokedConnections(
        document,
        (connection) => isTargetPage || userIds.includes(connection.context.userId),
        hasPageAccess(pageId)
      )
    })
    await Promise.all([graphQLSocketChecks, ...pageChecks, ...this.revalidateMeetings(userIds)])
  }

  private revalidateMeetings(userIds: string[]) {
    if (userIds.length === 0) return []
    return Array.from(this.meetingDocuments, ([meetingId, document]) =>
      closeRevokedConnections(
        document,
        (connection) => userIds.includes(connection.context.userId),
        hasMeetingAccess(meetingId)
      )
    )
  }

  async onConnect() {
    return {revalidationCountAtConnect: this.revalidationCount}
  }

  // revalidate reaches only attached connections, so check one that was still authenticating during a revalidation
  async connected({
    documentName,
    context,
    connection
  }: connectedPayload<{revalidationCountAtConnect?: number}>) {
    if (context.revalidationCountAtConnect === this.revalidationCount) return
    const hasAccess = documentName.startsWith('meeting:')
      ? hasMeetingAccess(documentName.slice('meeting:'.length))
      : hasPageAccess(CipherId.fromClient(documentName)[0])
    await closeIfRevoked(connection, hasAccess).catch((error) => {
      Logger.error(error)
      connection.close({code: 4403, reason: 'AccessChanged'})
    })
  }

  private getChannelName(documentName: string) {
    const [dbId] = CipherId.fromClient(documentName)
    return `publicPage:${dbId}`
  }

  async afterLoadDocument({documentName, document}: afterLoadDocumentPayload) {
    if (documentName.startsWith('meeting:')) {
      this.meetingDocuments.set(documentName.slice('meeting:'.length), document)
      return
    }
    if (!documentName.startsWith('page:')) return
    const channelName = this.getChannelName(documentName)
    this.sub.subscribe(channelName).catch(Logger.error)
    this.documentConnections.set(channelName, document)
  }

  async afterUnloadDocument({documentName}: afterUnloadDocumentPayload) {
    if (documentName.startsWith('meeting:')) {
      this.meetingDocuments.delete(documentName.slice('meeting:'.length))
      return
    }
    if (!documentName.startsWith('page:')) return
    const channelName = this.getChannelName(documentName)
    this.documentConnections.delete(channelName)
    await this.sub.unsubscribe(channelName)
  }
}
