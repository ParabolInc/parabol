import {MAX_SOCKET_MESSAGE_BYTES} from '../../client/shared/maxSocketMessageBytes'
import {getSocketToken, openGraphQLSocket, persistQuery, signUp} from './common'

const VIEWER_QUERY = `
  query GraphQLWsMessageLimitViewerQuery {
    viewer {
      id
    }
  }
`

const subscribeMessageOfBytes = (byteCount: number, id: string, docId: string) => {
  const messageOf = (padding: string) =>
    JSON.stringify({id, type: 'subscribe', payload: {query: '', docId, variables: {padding}}})
  return messageOf('x'.repeat(byteCount - messageOf('').length))
}

const openSignedInSocket = async () => {
  const {cookie, userId} = await signUp()
  const docId = await persistQuery(VIEWER_QUERY)
  const graphQLSocket = await openGraphQLSocket(getSocketToken(cookie))
  return {userId, docId, ...graphQLSocket}
}

test('the server runs a message at the limit', async () => {
  const {userId, docId, socket, waitFor} = await openSignedInSocket()
  const message = subscribeMessageOfBytes(MAX_SOCKET_MESSAGE_BYTES, 'atLimit', docId)
  expect(Buffer.byteLength(message)).toBe(MAX_SOCKET_MESSAGE_BYTES)
  socket.send(message)
  const result = await waitFor(({id, type}) => id === 'atLimit' && type === 'next')
  expect(result.payload).toEqual({data: {viewer: {id: userId}}})
  socket.close()
})

test('a message over the limit closes the socket', async () => {
  const {docId, socket, messages} = await openSignedInSocket()
  const closeCode = new Promise<number>((resolve) =>
    socket.addEventListener('close', (event) => resolve(event.code))
  )
  socket.send(subscribeMessageOfBytes(MAX_SOCKET_MESSAGE_BYTES + 1, 'overLimit', docId))
  expect(await closeCode).toBe(1006)
  expect(messages.filter(({id}) => id)).toEqual([])
})
