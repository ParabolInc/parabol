import './hocusPocus'
import uws, {type WebSocketBehavior} from 'uWebSockets.js'
import {activeYjsSockets} from './activeClients'
import {getIsRefusingSockets} from './getIsShuttingDown'
import {HocusPocusWebSocket} from './HocusPocusWebSocket'
import {redisHocusPocus} from './hocusPocus'
import {websocketMessagesDropped} from './metricsHandler'
import {Logger} from './utils/Logger'
import parseSessionId from './utils/parseSessionId'
import rejectCrossOriginRequest from './utils/rejectCrossOriginRequest'
import rejectNonWebSocketUpgrade from './utils/rejectNonWebSocketUpgrade'
import {runWithLogContext} from './utils/requestLogContext'
import type {SerializedHTTPRequest} from './utils/tiptap/RedisServerAffinity'

export type HocusPocusSocketData = {
  ip: string
  userId?: string
  sessionId?: string
  serializedHTTPRequest: SerializedHTTPRequest
  socket: HocusPocusWebSocket
  closed?: true
}

const getSocketLogContext = ({ip, sessionId}: HocusPocusSocketData) => ({
  ip,
  sessionId,
  component: 'yjs'
})

export const hocusPocusHandler: WebSocketBehavior<HocusPocusSocketData> = {
  maxPayloadLength: 1024 * 1024 * 64,
  compression: uws.SHARED_COMPRESSOR | uws.SHARED_DECOMPRESSOR,
  upgrade(res, req, context) {
    if (rejectNonWebSocketUpgrade(res, req)) return
    if (rejectCrossOriginRequest(res, req)) return
    // a server handing its documents to the others must not take them back
    if (getIsRefusingSockets()) {
      res.end()
      return
    }
    const headers = {} as SerializedHTTPRequest['headers']
    req.forEach((key, value) => {
      headers[key] = value
    })

    const ip =
      Buffer.from(res.getProxiedRemoteAddressAsText()).toString() ||
      Buffer.from(res.getRemoteAddressAsText()).toString()
    const pathname = req.getUrl()
    const query = req.getQuery()
    const serializedHTTPRequest = {
      method: req.getMethod(),
      url: query ? `${pathname}?${query}` : pathname,
      headers,
      socket: {remoteAddress: ip},
      connectedAt: Date.now()
    }
    res.upgrade<HocusPocusSocketData>(
      {
        ip,
        sessionId: parseSessionId(new URLSearchParams(query).get('sessionId')),
        serializedHTTPRequest,
        socket: undefined as any
      },
      req.getHeader('sec-websocket-key'),
      new Uint8Array(),
      req.getHeader('sec-websocket-extensions'),
      context
    )
  },
  open(ws) {
    activeYjsSockets.add(ws)
    const userData = ws.getUserData()
    userData.socket = new HocusPocusWebSocket(ws)
    runWithLogContext(getSocketLogContext(userData), () => {
      try {
        const {userId} = redisHocusPocus.onSocketOpen(
          userData.socket,
          userData.serializedHTTPRequest
        )
        userData.userId = userId
      } catch (e) {
        Logger.error('hocusPocusHandler: failed to open socket', e, {ip: userData.ip})
        userData.socket.close(1011)
      }
    })
  },
  async message(ws, message, isBinary) {
    if (!isBinary) return
    const userData = ws.getUserData()
    await runWithLogContext(getSocketLogContext(userData), async () => {
      try {
        await redisHocusPocus.onSocketMessage(userData.serializedHTTPRequest, message)
      } catch (e) {
        Logger.error('hocusPocusHandler: failed to handle message', e, {ip: userData.ip})
        userData.socket.close(1011)
      }
    })
  },
  dropped() {
    websocketMessagesDropped.inc({route: 'yjs'})
  },
  close(ws, code, reason) {
    activeYjsSockets.delete(ws)
    const userData = ws.getUserData()
    userData.closed = true
    userData.socket.readyState = 3
    const socketId = userData.serializedHTTPRequest.headers['sec-websocket-key']
    runWithLogContext(getSocketLogContext(userData), () => {
      try {
        redisHocusPocus.onSocketClose(socketId, code, reason)
      } catch (e) {
        Logger.error('hocusPocusHandler: failed to close socket', e, {ip: userData.ip})
      }
    })
  }
}
