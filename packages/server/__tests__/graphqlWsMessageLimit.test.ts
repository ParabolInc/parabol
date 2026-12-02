import {
  MAX_SOCKET_MESSAGE_BYTES,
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

const sendTooLong = (socket: WebSocket, id: string, paddingLength = MAX_SOCKET_MESSAGE_BYTES) =>
  socket.send(
    JSON.stringify({
      id,
      type: 'subscribe',
      payload: {query: '', docId: 'q_unused', variables: {padding: 'x'.repeat(paddingLength)}}
    })
  )

const waitForClose = (socket: WebSocket) =>
  new Promise<number>((resolve) => socket.addEventListener('close', (event) => resolve(event.code)))

const openAcknowledgedSocket = async () => {
  const {cookie, userId} = await signUp()
  return {userId, ...(await openGraphQLSocket(getSocketToken(cookie)))}
}

test('each operation too long for the socket fails alone and the socket keeps working', async () => {
  const {userId, socket, waitFor, messages} = await openAcknowledgedSocket()
  const docId = await persistQuery(VIEWER_QUERY)
  const closeCodes: number[] = []
  socket.addEventListener('close', (event) => closeCodes.push(event.code))
  const tooLongIds = ['first', 'second', 'third', 'fourth']

  tooLongIds.forEach((id) => sendTooLong(socket, id))
  socket.send(JSON.stringify({id: 'viewer', type: 'subscribe', payload: {query: '', docId}}))
  const viewerMessage = await waitFor(({id, type}) => id === 'viewer' && type === 'next')
  expect(viewerMessage.payload).toEqual({data: {viewer: {id: userId}}})
  expect(messages.filter(({id}) => id && tooLongIds.includes(id))).toEqual(
    tooLongIds.map((id) => ({id, type: 'error', payload: tooLongError}))
  )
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

test('a message over twice the limit closes the socket', async () => {
  const {socket, messages} = await openAcknowledgedSocket()
  const closeCode = waitForClose(socket)
  sendTooLong(socket, 'overHardCap', 2 * MAX_SOCKET_MESSAGE_BYTES)
  expect(await closeCode).toBe(1006)
  expect(messages.filter(({id}) => id)).toEqual([])
})
