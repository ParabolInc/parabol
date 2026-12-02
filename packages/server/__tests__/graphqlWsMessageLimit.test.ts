import {createClient} from 'graphql-ws'
import {
  MAX_SOCKET_MESSAGE_BYTES,
  TOO_LONG_MESSAGES_CLOSE_CODE,
  TOO_LONG_TO_SEND_ERROR
} from 'parabol-client/shared/isTooLongForSocket'
import {getSocketToken, HOST, openGraphQLSocket, persistQuery, signUp, WS_PROTOCOL} from './common'

const VIEWER_QUERY = `
  query GraphQLWsMessageLimitViewerQuery {
    viewer {
      id
    }
  }
`

const tooLongError = [{message: TOO_LONG_TO_SEND_ERROR, extensions: {code: 'BAD_USER_INPUT'}}]

const tooLongPayload = (paddingLength = MAX_SOCKET_MESSAGE_BYTES) => ({
  query: '',
  docId: 'q_unused',
  variables: {padding: 'x'.repeat(paddingLength)}
})

const sendTooLong = (socket: WebSocket, id: string, paddingLength?: number) =>
  socket.send(JSON.stringify({id, type: 'subscribe', payload: tooLongPayload(paddingLength)}))

const waitForClose = (socket: WebSocket) =>
  new Promise<number>((resolve) => socket.addEventListener('close', (event) => resolve(event.code)))

const openAcknowledgedSocket = async () => {
  const {cookie, userId} = await signUp()
  return {userId, ...(await openGraphQLSocket(getSocketToken(cookie)))}
}

test('an operation too long for the socket fails alone and the socket keeps working', async () => {
  const {userId, socket, waitFor} = await openAcknowledgedSocket()
  const docId = await persistQuery(VIEWER_QUERY)
  const closeCodes: number[] = []
  socket.addEventListener('close', (event) => closeCodes.push(event.code))

  sendTooLong(socket, 'tooLong')
  const tooLongMessage = await waitFor(({id}) => id === 'tooLong')
  expect(tooLongMessage).toEqual({id: 'tooLong', type: 'error', payload: tooLongError})

  socket.send(JSON.stringify({id: 'viewer', type: 'subscribe', payload: {query: '', docId}}))
  const viewerMessage = await waitFor(({id, type}) => id === 'viewer' && type === 'next')
  expect(viewerMessage.payload).toEqual({data: {viewer: {id: userId}}})
  expect(socket.readyState).toBe(WebSocket.OPEN)
  expect(closeCodes).toEqual([])
  socket.close()
})

test('a socket that has not been acknowledged is closed for a message too long', async () => {
  const socket = new WebSocket(`${WS_PROTOCOL}://${HOST}/`, 'graphql-transport-ws')
  const messageTypes: string[] = []
  socket.addEventListener('message', (event) =>
    messageTypes.push(JSON.parse(String(event.data)).type)
  )
  await new Promise((resolve) => socket.addEventListener('open', resolve))
  const closeCode = waitForClose(socket)
  sendTooLong(socket, 'tooLong')
  expect(await closeCode).toBe(1009)
  expect(messageTypes).toEqual([])
})

test('the third message too long closes the socket with a code the client retries', async () => {
  const {socket, messages} = await openAcknowledgedSocket()
  const closeCode = waitForClose(socket)
  sendTooLong(socket, 'first')
  sendTooLong(socket, 'second')
  sendTooLong(socket, 'third')
  expect(await closeCode).toBe(TOO_LONG_MESSAGES_CLOSE_CODE)
  expect(messages.filter(({id}) => id)).toEqual([
    {id: 'first', type: 'error', payload: tooLongError},
    {id: 'second', type: 'error', payload: tooLongError}
  ])
})

test('a message over twice the limit closes the socket', async () => {
  const {socket, messages} = await openAcknowledgedSocket()
  const closeCode = waitForClose(socket)
  sendTooLong(socket, 'overHardCap', 2 * MAX_SOCKET_MESSAGE_BYTES)
  expect(await closeCode).toBe(1006)
  expect(messages.filter(({id}) => id)).toEqual([])
})

test('the graphql-ws client reconnects after that close and gets the error on the new socket', async () => {
  const {cookie, userId} = await signUp()
  const docId = await persistQuery(VIEWER_QUERY)
  const closeCodes: number[] = []
  let connectionCount = 0
  const client = createClient({
    url: `${WS_PROTOCOL}://${HOST}/`,
    webSocketImpl: WebSocket,
    connectionParams: {token: getSocketToken(cookie)},
    lazy: false,
    retryAttempts: 2,
    retryWait: async () => {},
    on: {
      connected: () => {
        connectionCount++
      },
      closed: (event) => {
        closeCodes.push((event as CloseEvent).code)
      }
    }
  })
  const run = (payload: {query: string}) =>
    new Promise<{data?: unknown; errors?: unknown; closeCode?: number}>((resolve) => {
      client.subscribe(payload, {
        next: (data) => resolve({data}),
        error: (error) =>
          resolve(Array.isArray(error) ? {errors: error} : {closeCode: (error as CloseEvent).code}),
        complete: () => {}
      })
    })

  const tooLongResults = await Promise.all([
    run(tooLongPayload()),
    run(tooLongPayload()),
    run(tooLongPayload())
  ])
  expect(tooLongResults).toEqual([
    {errors: tooLongError},
    {errors: tooLongError},
    {errors: tooLongError}
  ])
  expect(closeCodes).toEqual([TOO_LONG_MESSAGES_CLOSE_CODE])
  expect(connectionCount).toBe(2)

  const viewerQuery = {query: '', docId}
  expect(await run(viewerQuery)).toEqual({data: {data: {viewer: {id: userId}}}})
  await client.dispose()
})
