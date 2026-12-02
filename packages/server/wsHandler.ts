import uws from 'uWebSockets.js'
import type {ExecutionArgs, ExecutionResult} from 'graphql'
import {type execute, GraphQLError, type subscribe} from 'graphql'
import {CloseCode, handleProtocols, MessageType, stringifyMessage} from 'graphql-ws'
import {type Extra, makeBehavior, type UpgradeData} from 'graphql-ws/use/uWebSockets'
import type http from 'http'
import {decode} from 'jsonwebtoken'
import {
  MAX_SOCKET_MESSAGE_BYTES,
  TOO_LONG_MESSAGES_CLOSE_CODE,
  TOO_LONG_TO_SEND_ERROR
} from '../client/shared/isTooLongForSocket'
import {SubscriptionChannel} from '../client/types/constEnums'
import sleep from '../client/utils/sleep'
import {activeClients} from './activeClients'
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
import socketDrainSchedule from './socketDrainSchedule'
import {createCookieHeaders, getAuthTokenFromCookie} from './utils/authCookie'
import checkBlacklistJWT from './utils/checkBlacklistJWT'
import {getTeamMemberUserIds} from './utils/getTeamMemberUserIds'
import {getUserSocketCount} from './utils/getUserSocketCount'
import getVerifiedAuthToken from './utils/getVerifiedAuthToken'
import isWorthCompressingSocketMessage from './utils/isWorthCompressingSocketMessage'
import {Logger} from './utils/Logger'
import parseSessionId from './utils/parseSessionId'
import publish from './utils/publish'
import readSubscribeId from './utils/readSubscribeId'
import rejectNonWebSocketUpgrade from './utils/rejectNonWebSocketUpgrade'
import {CLIENT_IP_POS} from './utils/uwsGetIP'
import {extractPersistedOperationId, getPersistedOperation, type ServerContext, yoga} from './yoga'

declare module 'graphql-ws/use/uWebSockets' {
  interface UpgradeData {
    ip: string
    upgradeStartedAt: number
    closed?: true
    tooLongMessageCount?: number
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
    socketId: string
    sessionId?: string
    resubscribe: Record<string, () => void>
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

export const wsHandler = makeBehavior<{token?: string; docId?: string; sessionId?: string}>({
  onConnect: async (ctx) => {
    const {connectionParams, extra} = ctx

    let authToken = extra.socket.authToken
    if (!authToken) {
      const token = connectionParams?.token
      if (typeof token === 'string') {
        const verifiedToken = getVerifiedAuthToken(token)
        if (!verifiedToken?.sub) return false
        const isBlacklistedJWT = await checkBlacklistJWT(verifiedToken)
        if (isBlacklistedJWT) return false
        authToken = verifiedToken
      }
    }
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
    extra.resubscribe = {}
    extra.dataLoaders = {}
    activeClients.set(extra.socketId, extra)
    websocketConnects.inc()
    websocketConnectDuration.observe({outcome: 'connected'}, secondsSinceUpgrade(extra.socket))
    logOperation({authToken, ip: extra.ip, operation: 'connectSocket', variables: {}})
    if (socketCount === 0) {
      handleFirstConnection(user, teamIds).catch(Logger.log)
    }
    return {version: __APP_VERSION__}
  },
  async onNext(context, _id, payload, {contextValue}, result) {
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
        mutationToken !== context.extra.authToken
      ) {
        context.extra.authToken = mutationToken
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
      const {resubscribe} = extra
      const nextAuthToken = new AuthToken(decode(jwt) as any)
      extra.authToken = (contextValue as ServerContext).authToken = nextAuthToken
      // wait for other payloads to get flushed to the client before resubscribing
      setTimeout(() => {
        Object.keys(resubscribe).forEach((key) => {
          resubscribe[key]!()
        })
      }, 1000)
    } else if (notificationSub?.fieldName === 'InvalidateSessionsPayload') {
      // keyed on fieldName so a payload that fails to resolve, like a hard-deleted user's, still ends the session
      throw new GraphQLError('Session invalidated', {
        extensions: {
          code: 'SESSION_INVALIDATED'
        }
      })
    }
    return subResult
  },
  onOperation: (ctx, id, payload, _args, result) => {
    // graphql-ws has no message that acknowledges a subscribe, so like its author suggests (enisdenjo/graphql-ws#364),
    // a ping carries the client's ackId once the subscription is listening, ahead of its first next message
    const ackId = payload.extensions?.ackId
    if (
      typeof ackId !== 'string' ||
      !(id in ctx.subscriptions) ||
      !(Symbol.asyncIterator in result)
    ) {
      return
    }
    ctx.extra.socket.send(stringifyMessage({type: MessageType.Ping, payload: {ackId}}))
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
        delete ctx.subscriptions[id]
        if (!oldSub || !('return' in oldSub)) return
        await oldSub.return(undefined)
        const encoder = new TextEncoder()
        const arrayBuffer = encoder.encode(JSON.stringify({type: 'subscribe', id, payload: params}))
          .buffer as ArrayBuffer
        // wait a tick for the old subscriptions to get removed before starting them again
        await sleep(1)
        if (!ctx.extra.socket.closed) {
          wsHandler?.message?.(ctx.extra.socket, arrayBuffer, false)
        }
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
    // graphql-ws sends the complete message after this returns, so the socket can close on the next tick
    if (extra.onIdle && Object.keys(dataLoaders).length === 0) setImmediate(extra.onIdle)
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
    Object.values(extra.dataLoaders).forEach((dl) => dl.dispose())
    extra.dataLoaders = {}
    extra.resubscribe = {}
    activeClients.delete(extra.socketId)
    extra.socket.closed = true

    // Wait for the notification subscription to unsubscribe
    // Don't do it in notificationSubscription because
    // subscriptions get re-run when the authToken updates.
    // A client may also reconnect quickly, and every client of a server that is shutting down is reconnecting
    await sleep(getIsShuttingDown() ? Math.max(1000, socketDrainSchedule.reconnectGrace) : 1000)
    const socketCount = await getUserSocketCount(viewerId)
    const user = {id: viewerId, isConnected: false}
    if (socketCount === 0) {
      const userIds = await getTeamMemberUserIds(teamIds)
      const data = {user}
      userIds.forEach(({userId}) => {
        publish(SubscriptionChannel.NOTIFICATION, userId, 'DisconnectSocketPayload', data)
      })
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

// uWS closes the socket on a longer message without telling the client why. Taking up to twice the limit lets
// an outdated client's long operation fail with an error until it reloads. A connected socket that keeps sending
// them is closed with a code the client retries, so it sends the operation again on a new socket and gets the error
wsHandler.maxPayloadLength = 2 * MAX_SOCKET_MESSAGE_BYTES
const MAX_TOO_LONG_MESSAGES_PER_SOCKET = 2
const isAcknowledged = (socket: Extra['socket']) =>
  activeClients.get(socket.persistedRequest.headers['sec-websocket-key']!)?.socket === socket
const handleGraphQLMessage = wsHandler.message!
wsHandler.message = (socket, message, isBinary) => {
  if (message.byteLength <= MAX_SOCKET_MESSAGE_BYTES) {
    return handleGraphQLMessage(socket, message, isBinary)
  }
  const graphQLSocket = socket as Extra['socket']
  const operationId = isAcknowledged(graphQLSocket) ? readSubscribeId(message) : undefined
  if (!operationId) {
    socket.end(1009, 'Message too big')
    return
  }
  graphQLSocket.tooLongMessageCount = (graphQLSocket.tooLongMessageCount ?? 0) + 1
  if (graphQLSocket.tooLongMessageCount > MAX_TOO_LONG_MESSAGES_PER_SOCKET) {
    socket.end(TOO_LONG_MESSAGES_CLOSE_CODE, 'Too many messages too long')
    return
  }
  const tooLongError = new GraphQLError(TOO_LONG_TO_SEND_ERROR, {
    extensions: {code: 'BAD_USER_INPUT'}
  })
  socket.send(stringifyMessage({id: operationId, type: MessageType.Error, payload: [tooLongError]}))
}

// Hack because graphql-ws doesn't support a way to extract the IP address, so we override the upgrade method
wsHandler.upgrade = async (res, req, context) => {
  if (rejectNonWebSocketUpgrade(res, req)) return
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
  // previous clients send the token via the connectionParams in onConnect
  // thus we should not reject them here atm. if the cookie is not present
  //if (!(typeof token === 'string')) {
  //  res.writeStatus('401 Unauthorized').end()
  //  return
  //}
  let freshToken: AuthToken | null = null
  if (typeof token === 'string') {
    const authToken = getVerifiedAuthToken(token)
    const viewerId = authToken?.sub
    const [isBlacklistedJWT, user, tmsRows] =
      authToken && viewerId
        ? await Promise.all([
            checkBlacklistJWT(authToken),
            getKysely()
              .selectFrom('User')
              .select(['id', 'inactive', 'lastSeenAt', 'email'])
              .where('id', '=', viewerId)
              .where('isRemoved', '=', false)
              .executeTakeFirst(),
            getKysely()
              .selectFrom('TeamMember')
              .innerJoin('Team', 'Team.id', 'TeamMember.teamId')
              .select('TeamMember.teamId')
              .where('TeamMember.userId', '=', viewerId)
              .where('TeamMember.isNotRemoved', '=', true)
              .where('Team.isArchived', '=', false)
              .execute()
          ])
        : ([true, null, []] as const)

    if (isAborted) {
      websocketConnectDuration.observe({outcome: 'abandoned'}, secondsSinceUpgrade(upgradeData))
      return
    }
    if (!authToken || isBlacklistedJWT || !user) {
      // We cannot reject here with a 401 because it will be swallowed by the browser and the client cannot distinguish it from other connection errors
      // Let us reject after we've established the connection
      // Setting an empty token here to not allow passing an additional token via the connectionParams in onConnect
      upgradeData.authToken = {} as AuthToken
    } else {
      upgradeData.user = user
      freshToken = getFreshTokenIfNeeded(
        authToken,
        tmsRows.map((r) => r.teamId)
      )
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
