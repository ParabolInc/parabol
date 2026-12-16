import uws from 'uWebSockets.js'
import type {ExecutionArgs, ExecutionResult, execute, subscribe} from 'graphql'
import {getOperationAST} from 'graphql'
import {CloseCode, handleProtocols, MessageType, parseMessage, stringifyMessage} from 'graphql-ws'
import {type Extra, makeBehavior, type UpgradeData} from 'graphql-ws/use/uWebSockets'
import type http from 'http'
import {decode} from 'jsonwebtoken'
import {MAX_SOCKET_MESSAGE_BYTES} from '../client/shared/maxSocketMessageBytes'
import {SubscriptionChannel} from '../client/types/constEnums'
import sleep from '../client/utils/sleep'
import {activeClients} from './activeClients'
import {closeSessionSocket, makeSessionInvalidatedError} from './closeEndedSessionSockets'
import AuthToken from './database/types/AuthToken'
import {getNewDataLoader} from './dataloader/getNewDataLoader'
import {getFreshTokenIfNeeded} from './getFreshTokenIfNeeded'
import {getIsBusy} from './getIsBusy'
import {getIsRefusingSockets, getIsShuttingDown} from './getIsShuttingDown'
import getRateLimiter from './graphql/getRateLimiter'
import {handleFirstConnection} from './handleFirstConnection'
import {logOperation} from './logOperation'
import {
  websocketConnectAttempts,
  websocketConnectDuration,
  websocketConnects,
  websocketMessagesDropped
} from './metricsHandler'
import getKysely from './postgres/getKysely'
import refreshSocketTeams from './refreshSocketTeams'
import {revalidateNewGraphQLSocket} from './revalidateGraphQLSockets'
import socketDrainSchedule from './socketDrainSchedule'
import handleSupportSocketEvent from './support/handleSupportSocketEvent'
import {getAuthTokenFromCookie} from './utils/authCookie'
import checkBlacklistJWT from './utils/checkBlacklistJWT'
import createCookieHeaders from './utils/createCookieHeaders'
import {getActiveTeamIds} from './utils/getActiveTeamIds'
import {getTeamMemberUserIds} from './utils/getTeamMemberUserIds'
import {getUserSocketCount} from './utils/getUserSocketCount'
import getVerifiedAuthToken from './utils/getVerifiedAuthToken'
import isWorthCompressingSocketMessage from './utils/isWorthCompressingSocketMessage'
import {Logger} from './utils/Logger'
import parseSessionId from './utils/parseSessionId'
import publish from './utils/publish'
import rejectCrossOriginRequest from './utils/rejectCrossOriginRequest'
import rejectNonWebSocketUpgrade from './utils/rejectNonWebSocketUpgrade'
import type SubscriptionIterator from './utils/SubscriptionIterator'
import {CLIENT_IP_POS} from './utils/uwsGetIP'
import {
  extractPersistedOperationId,
  getPersistedOperation,
  makeUnknownOperationError,
  type ServerContext,
  yoga
} from './yoga'

type SubscriptionRestart = {
  isCompletedByClient: boolean
  onOldSubCompleted: (canRestart: boolean) => void
}

declare module 'graphql-ws/use/uWebSockets' {
  interface UpgradeData {
    ip: string
    upgradeStartedAt: number
    closed?: true
    // A restart ends a subscription, waits for graphql-ws to complete it, then starts its id again. graphql-ws ignores a
    // complete for an id it isn't running, so one the client sends meanwhile is kept here, where the message handler,
    // which only gets the socket, can find it
    subscriptionRestarts?: Map<string, SubscriptionRestart>
    authToken?: AuthToken
    user?: {
      id: string
      inactive: boolean
      lastSeenAt: Date
      email: string
    }
  }
  interface Extra {
    ip: string
    authToken: AuthToken
    // who the socket connected as. Its token can change, but never to another user's
    viewerId: string
    socketId: string
    sessionId?: string
    resubscribe: Record<string, () => Promise<void>>
    // every subscription that is listening, including any that graphql-ws lost track of
    eventIterators: Set<SubscriptionIterator>
    latestTeamRead?: symbol
    // not present for subscription IDs
    dataLoaders: Record<string, ReturnType<typeof getNewDataLoader>>
    // set while a draining server waits for this socket's running queries and mutations to finish
    onIdle?: () => void
  }
}

// yoga's envelop may augment the `execute` and `subscribe` operations
// so we need to make sure we always use the freshest instance
type EnvelopedExecutionArgs = ExecutionArgs & {
  rootValue: {
    execute: typeof execute | typeof subscribe
    subscribe: typeof subscribe
  }
}
const dehydrateResult = (result: ExecutionResult) => {
  const {data, ...rest} = result
  if (!data) return result
  const subscriptionName = Object.keys(data)[0]!
  const subscriptionPayload = data[subscriptionName] as {
    fieldName: string
    __typename?: string
    [fieldName: string]: any
  }
  const {fieldName, __typename} = subscriptionPayload
  const fields = {
    fieldName,
    [fieldName]: subscriptionPayload[fieldName],
    ...(__typename && {__typename})
  }
  const dehydratedData = {[subscriptionName]: fields}
  return {...rest, data: dehydratedData}
}

const secondsSinceUpgrade = ({upgradeStartedAt}: Pick<UpgradeData, 'upgradeStartedAt'>) =>
  (performance.now() - upgradeStartedAt) / 1000

export const wsHandler = makeBehavior<{docId?: string; sessionId?: string}>({
  onConnect: async (ctx) => {
    const {connectionParams, extra} = ctx

    const {authToken} = extra.socket
    if (!authToken) return false
    const {sub: viewerId, tms: teamIds} = authToken
    if (!viewerId) return false

    const [socketCount, user] = await Promise.all([
      // getUserSocketCount must run before the notification subscription start is received
      getUserSocketCount(viewerId),
      extra.socket.user ??
        getKysely()
          .selectFrom('User')
          .select(['id', 'inactive', 'lastSeenAt', 'email'])
          .where('id', '=', viewerId)
          .where('isRemoved', '=', false)
          .executeTakeFirst()
    ])
    // graphql-ws only calls onDisconnect for an acknowledged socket, so a socket that closed during the awaits would never leave activeClients
    if (!user || extra.socket.closed) return false

    extra.authToken = authToken
    const forwarded = extra.persistedRequest.headers['x-forwarded-for']
    const clientIP =
      typeof forwarded === 'string' ? forwarded.split(',').at(CLIENT_IP_POS)?.trim() : ''
    extra.ip = clientIP || extra.socket.ip
    extra.socketId = extra.persistedRequest.headers['sec-websocket-key']!
    extra.sessionId = parseSessionId(connectionParams?.sessionId)
    extra.viewerId = viewerId
    extra.resubscribe = {}
    extra.eventIterators = new Set()
    extra.dataLoaders = {}
    activeClients.add(extra)
    // not awaited, because graphql-ws never calls onDisconnect for a socket that closes before it's acknowledged
    revalidateNewGraphQLSocket(extra).catch(Logger.error)
    websocketConnects.inc()
    websocketConnectDuration.observe({outcome: 'connected'}, secondsSinceUpgrade(extra.socket))
    logOperation({authToken, ip: extra.ip, operation: 'connectSocket', variables: {}})
    if (socketCount === 0) {
      handleFirstConnection(user, teamIds).catch(Logger.log)
      handleSupportSocketEvent('firstConnect', authToken, extra.socketId).catch(Logger.log)
    }
    return {version: __APP_VERSION__}
  },
  async onNext(context, id, payload, {contextValue}, result) {
    const isSubscription = (payload as any).docId.startsWith('s')
    if (!isSubscription) {
      // Sync auth token changes from mutations back to the WS connection.
      // Mutations like addTeam, acceptTeamInvitation, joinTeam update
      // contextValue.authToken with a new tms array. Without this sync,
      // subsequent queries on the same connection would use stale tms.
      const mutationToken = (contextValue as ServerContext).authToken
      const initialToken = (contextValue as any)._wsAuthTokenAtStart as AuthToken | undefined
      // Only sync if the mutation itself changed authToken (not just extra.authToken being
      // updated externally by an AuthTokenPayload subscription event after this op started).
      if (
        mutationToken &&
        mutationToken !== initialToken &&
        mutationToken !== context.extra.authToken &&
        mutationToken.sub === context.extra.viewerId
      ) {
        context.extra.authToken = mutationToken
        refreshSocketTeams(context.extra).catch(Logger.error)
      }
      return result
    }
    const subResult = dehydrateResult(result)
    const notificationSub = subResult.data?.notificationSubscription as
      | {
          fieldName?: string
          AuthTokenPayload?: {id: string}
        }
      | undefined
    const jwt = notificationSub?.AuthTokenPayload?.id
    if (jwt) {
      const {extra} = context
      // the new token gets a jti of its own, so an ended session must neither take it nor send it to its client
      if (await checkBlacklistJWT(extra.authToken, true)) {
        closeSessionSocket(extra, id)
        throw makeSessionInvalidatedError()
      }
      const nextAuthToken = new AuthToken(decode(jwt) as any)
      extra.authToken = (contextValue as ServerContext).authToken = nextAuthToken
      refreshSocketTeams(extra).catch(Logger.error)
    } else if (notificationSub?.fieldName === 'InvalidateSessionsPayload') {
      // keyed on fieldName so a payload that fails to resolve, like a hard-deleted user's, still ends the session
      closeSessionSocket(context.extra, id)
      throw makeSessionInvalidatedError()
    }
    return subResult
  },
  onOperation: (ctx, id, payload, {contextValue, document, operationName}, result) => {
    if (!(id in ctx.subscriptions) || !(Symbol.asyncIterator in result)) return
    const {extra} = ctx
    const isSubscription = getOperationAST(document, operationName)?.operation === 'subscription'
    const {_wsAuthTokenAtStart} = contextValue as {_wsAuthTokenAtStart: AuthToken}
    if (isSubscription && _wsAuthTokenAtStart !== extra.authToken) {
      // A restart skips a subscription that is still starting, so one that read a token the socket has since replaced
      // restarts once graphql-ws has stored it, and only the restarted one is acknowledged.
      // A reused id can leave graphql-ws holding a later start, so this one is also ended
      setImmediate(() => {
        extra.resubscribe[id]?.().catch(Logger.error)
        if ('return' in result) result.return(undefined).catch(Logger.error)
      })
      return
    }
    // graphql-ws has no message that acknowledges a subscribe, so like its author suggests (enisdenjo/graphql-ws#364),
    // a ping carries the client's ackId once the subscription is listening, ahead of its first next message
    const ackId = payload.extensions?.ackId
    if (typeof ackId !== 'string') return
    extra.socket.send(stringifyMessage({type: MessageType.Ping, payload: {ackId}}))
  },
  execute: (args) => {
    return (args as EnvelopedExecutionArgs).rootValue.execute(args)
  },
  subscribe: (args) => (args as EnvelopedExecutionArgs).rootValue.subscribe(args),
  onSubscribe: async (ctx, id, params) => {
    const {extra} = ctx
    const {ip, authToken, socketId, sessionId, resubscribe} = extra
    const docId = extractPersistedOperationId(params as any)
    const query = await getPersistedOperation(docId!)
    if (!query) return [makeUnknownOperationError()]
    const {schema, execute, subscribe, parse, contextFactory} = yoga.getEnveloped({
      ...ctx,
      // armor requires a docId to know this isn't an adhoc query
      docId,
      authToken,
      // like yoga's own context, so plugins can see the operation before it is parsed
      params: {query}
    })
    // Like yoga's HTTP path: its parser cache hands back the document without parsing it again,
    // but every plugin's onParse still runs, and the Prometheus metrics only count operations they saw there
    const document = parse(query)

    const rateLimiter = getRateLimiter()
    const isSubscription = docId.startsWith('s')

    if (isSubscription) {
      resubscribe[id] = async () => {
        const oldSub = ctx.subscriptions[id]
        // one that is still starting restarts in onOperation if the token changed. Removing it would end it without telling the client
        if (!oldSub || !('return' in oldSub)) return
        // Ending it doesn't stop an event it already pulled. Once that is sent, graphql-ws completes the id and frees
        // it after onComplete, so a restart sent sooner would be completed and dropped along with it
        const {promise: oldSubCompleted, resolve: onOldSubCompleted} =
          Promise.withResolvers<boolean>()
        const restart: SubscriptionRestart = {isCompletedByClient: false, onOldSubCompleted}
        const subscriptionRestarts = (extra.socket.subscriptionRestarts ??= new Map())
        subscriptionRestarts.set(id, restart)
        delete ctx.subscriptions[id]
        try {
          await oldSub.return(undefined)
          const canRestart = await oldSubCompleted
          if (!canRestart) return
          await new Promise((resolve) => setImmediate(resolve))
        } finally {
          subscriptionRestarts.delete(id)
        }
        if (ctx.extra.socket.closed || restart.isCompletedByClient) return
        const encoder = new TextEncoder()
        const arrayBuffer = encoder.encode(JSON.stringify({type: 'subscribe', id, payload: params}))
          .buffer as ArrayBuffer
        // graphql-ws refuses it once the socket has closed
        Promise.resolve(wsHandler.message?.(ctx.extra.socket, arrayBuffer, false)).catch(
          Logger.error
        )
      }
    } else {
      // subscribe functions don't need a dataloader since they just kickstart an async iterator
      if (extra.dataLoaders[id]) {
        Logger.error('Overwriting an existing dataloader on wsHandler.onSubscribe')
      }
      extra.dataLoaders[id] = getNewDataLoader('wsHandler.onSubscribe')
    }
    const envelopeContext = await contextFactory()
    const args: EnvelopedExecutionArgs = {
      schema,
      operationName: params.operationName,
      document,
      variableValues: params.variables,
      // the same object parse saw, because envelop plugins key what they learned while parsing on it
      contextValue: Object.assign(envelopeContext, {
        // dataLoader will be null for subscriptions
        dataLoader: extra.dataLoaders[id] || null,
        rateLimiter,
        ip,
        authToken,
        socketId,
        sessionId,
        eventIterators: extra.eventIterators,
        traceparent:
          typeof params.extensions?.traceparent === 'string'
            ? params.extensions.traceparent
            : undefined,
        _wsAuthTokenAtStart: authToken
      }),
      rootValue: {
        execute,
        subscribe
      }
    }
    return args
  },
  onComplete: (ctx, id) => {
    const {extra} = ctx
    const {dataLoaders, resubscribe} = extra
    dataLoaders[id]?.dispose()
    delete dataLoaders[id]
    delete resubscribe[id]
    extra.socket.subscriptionRestarts?.get(id)?.onOldSubCompleted(true)
    // graphql-ws sends the complete message after this returns, so the socket can close on the next tick
    if (extra.onIdle && Object.keys(dataLoaders).length === 0) setImmediate(extra.onIdle)
  },
  onError: (ctx, id) => {
    const {resubscribe, socket} = ctx.extra
    // the client treats an error as the end of the operation, so nothing may start it again
    delete resubscribe[id]
    socket.subscriptionRestarts?.get(id)?.onOldSubCompleted(false)
  },
  onDisconnect: async (ctx) => {
    const {extra} = ctx
    const {authToken} = extra
    const {sub: viewerId, tms: teamIds} = authToken
    // Ensure every active subscription iterator is released.
    // graphql-ws is supposed to .return() each entry in ctx.subscriptions
    // before firing onDisconnect, but abnormal closes (socket error, uWS aborts,
    // process-to-client network drops) can leave entries behind. Those iterators
    // pin the upstream SubscriptionIterator + Redis pub/sub listener and
    // context.dataLoader, producing the leaked-generator-closure signature we saw
    // in heap snapshots. Running .return() here is idempotent and safe.
    await Promise.all(
      Object.keys(ctx.subscriptions).map(async (id) => {
        const sub = ctx.subscriptions[id]
        delete ctx.subscriptions[id]
        if (!sub || typeof (sub as {return?: unknown}).return !== 'function') return
        try {
          await (sub as AsyncIterator<unknown>).return!(undefined)
        } catch (e) {
          Logger.log(`wsHandler.onDisconnect: sub ${id} return threw: ${e}`)
        }
      })
    )
    extra.eventIterators.forEach((iterator) => iterator.return())
    Object.values(extra.dataLoaders).forEach((dl) => dl.dispose())
    extra.dataLoaders = {}
    extra.resubscribe = {}
    activeClients.delete(extra)
    extra.socket.closed = true
    extra.socket.subscriptionRestarts?.forEach(({onOldSubCompleted}) => onOldSubCompleted(false))
    handleSupportSocketEvent('close', authToken, extra.socketId).catch(Logger.log)

    // Wait for the notification subscription to unsubscribe
    // Don't do it in notificationSubscription because
    // subscriptions get re-run when the authToken updates.
    // A client may also reconnect quickly, and every client of a server that is shutting down is reconnecting
    await sleep(getIsShuttingDown() ? Math.max(1000, socketDrainSchedule.reconnectGrace) : 1000)
    const user = {id: viewerId, isConnected: false}
    // graphql-ws drops the promise this returns, so a rejection here would crash the server
    try {
      const socketCount = await getUserSocketCount(viewerId)
      if (socketCount === 0) {
        const userIds = await getTeamMemberUserIds(teamIds)
        const data = {user}
        userIds.forEach(({userId}) => {
          publish(SubscriptionChannel.NOTIFICATION, userId, 'DisconnectSocketPayload', data)
        })
        handleSupportSocketEvent('lastClose', authToken, extra.socketId).catch(Logger.log)
      }
    } catch (error) {
      Logger.warn('wsHandler: could not tell teammates that a user went offline', error)
    }
  },
  onClose: (ctx, code) => {
    if (ctx.acknowledged) return
    ctx.extra.socket.closed = true
    // graphql-ws closes as Forbidden when onConnect refuses a connection, and as InternalServerError when it throws.
    // Any other close before the acknowledgement is the client going away
    const outcome =
      code === CloseCode.Forbidden
        ? 'rejected'
        : code === CloseCode.InternalServerError
          ? 'failed'
          : 'abandoned'
    websocketConnectDuration.observe({outcome}, secondsSinceUpgrade(ctx.extra.socket))
  }
})

// uWS drops a send while the socket has more than maxBackpressure queued, and graphql-ws counts a dropped message as sent.
// uWS calls drain before the queue is empty, so graphql-ws sends an operation's next message while most of the last one
// is still queued. The 64 KiB default dropped the message after any larger result, like the @defer payloads that follow
// a meeting query. graphql-ws holds each operation until a drain, so a queue only nears this limit for a slow client
wsHandler.maxBackpressure = 4 * 1024 * 1024
wsHandler.dropped = () => {
  websocketMessagesDropped.inc({route: 'graphql'})
}

wsHandler.compression = uws.SHARED_COMPRESSOR | uws.SHARED_DECOMPRESSOR
// graphql-ws sends every message without asking for compression, so the socket asks for it on the large ones
const openGraphQLSocket = wsHandler.open!
wsHandler.open = (socket) => {
  const send = socket.send.bind(socket)
  socket.send = (message, isBinary, compress) =>
    send(message, isBinary, compress ?? isWorthCompressingSocketMessage(message))
  openGraphQLSocket(socket)
}

const getCompletedOperationId = (message: ArrayBuffer) => {
  try {
    const clientMessage = parseMessage(Buffer.from(message).toString())
    return clientMessage.type === MessageType.Complete ? clientMessage.id : undefined
  } catch {
    // graphql-ws closes the socket for a message it can't read
    return undefined
  }
}

const handleGraphQLMessage = wsHandler.message!
wsHandler.message = (socket, message, isBinary) => {
  const {subscriptionRestarts} = socket as Extra['socket']
  // only a socket with a restart under way reads its messages twice
  if (subscriptionRestarts?.size) {
    const completedId = getCompletedOperationId(message)
    const restart = completedId ? subscriptionRestarts.get(completedId) : undefined
    if (restart) restart.isCompletedByClient = true
  }
  return handleGraphQLMessage(socket, message, isBinary)
}

wsHandler.maxPayloadLength = MAX_SOCKET_MESSAGE_BYTES

// Hack because graphql-ws doesn't support a way to extract the IP address, so we override the upgrade method
wsHandler.upgrade = async (res, req, context) => {
  if (rejectNonWebSocketUpgrade(res, req)) return
  if (rejectCrossOriginRequest(res, req)) return
  // check isRefusingSockets here instead of the onConnect handler because onConnect can only send a 4403 FORBIDDEN
  // which is what we send when we want to invalidate a session (ie log them out)
  // Here, we want them to keep trying, and hopefully they get proxied to a different server that is not shutting down
  const isUnavailable = getIsRefusingSockets() || getIsBusy()
  if (isUnavailable) {
    res.end()
    return
  }
  const upgradeStartedAt = performance.now()
  websocketConnectAttempts.inc()
  const headers: http.IncomingHttpHeaders = {}
  req.forEach((key, value) => {
    if (headers[key]) {
      Logger.warn(`wsHandler: overwriting ${key} header. The user may not be able to log in`)
    }
    headers[key] = value
  })
  const ip =
    Buffer.from(res.getProxiedRemoteAddressAsText()).toString() ||
    Buffer.from(res.getRemoteAddressAsText()).toString()
  const upgradeData: UpgradeData = {
    ip,
    upgradeStartedAt,
    persistedRequest: {
      method: req.getMethod(),
      url: req.getUrl(),
      query: req.getQuery(),
      headers
    }
  }
  const webSocketKey = req.getHeader('sec-websocket-key')
  const webSocketProtocol =
    handleProtocols(req.getHeader('sec-websocket-protocol')) || new Uint8Array()
  const webSocketExtensions = req.getHeader('sec-websocket-extensions')

  let isAborted = false
  res.onAborted(() => {
    isAborted = true
  })

  const token = getAuthTokenFromCookie(headers['cookie'])
  let freshToken: AuthToken | null = null
  if (typeof token === 'string') {
    const authToken = getVerifiedAuthToken(token)
    const viewerId = authToken?.sub
    const viewerLookups =
      authToken && viewerId
        ? await Promise.all([
            checkBlacklistJWT(authToken),
            getKysely()
              .selectFrom('User')
              .select(['id', 'inactive', 'lastSeenAt', 'email'])
              .where('id', '=', viewerId)
              .where('isRemoved', '=', false)
              .executeTakeFirst(),
            getActiveTeamIds(viewerId)
          ]).catch((error: unknown) => {
            Logger.warn('wsHandler: could not look up the user opening a socket', error)
            return null
          })
        : ([true, null, []] as const)

    if (isAborted) {
      websocketConnectDuration.observe({outcome: 'abandoned'}, secondsSinceUpgrade(upgradeData))
      return
    }
    // uWS drops the promise this returns, so a failed lookup must not throw. Upgrading without a user would make
    // onConnect refuse the socket with a 4403, which signs the user out, so the client is left to retry instead
    if (!viewerLookups) {
      websocketConnectDuration.observe({outcome: 'failed'}, secondsSinceUpgrade(upgradeData))
      res.cork(() => {
        res.end()
      })
      return
    }
    const [isBlacklistedJWT, user, teamIds] = viewerLookups
    // We cannot reject here with a 401 because it will be swallowed by the browser and the client cannot distinguish it from other connection errors
    // Without a token, onConnect rejects it once the connection is established
    if (authToken && !isBlacklistedJWT && user) {
      upgradeData.user = user
      freshToken = getFreshTokenIfNeeded(authToken, teamIds)
      upgradeData.authToken = freshToken || authToken
    }
  }

  res.cork(() => {
    res.writeStatus('101 Switching Protocols')
    if (freshToken) {
      const cookieHeaders = createCookieHeaders(freshToken)
      cookieHeaders.forEach((header) => {
        res.writeHeader('set-cookie', header)
      })
    }
    res.upgrade(upgradeData, webSocketKey, webSocketProtocol, webSocketExtensions, context)
  })
}
