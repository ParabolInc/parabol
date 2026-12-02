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
  const ack = graphQLSocket.messages.find(({type}) => type === 'connection_ack')
  return {userId, docId, maxMessageBytes: ack?.payload?.maxMessageBytes, ...graphQLSocket}
}

test('the server gives its limit in connection_ack and runs a message that long', async () => {
  const {userId, docId, maxMessageBytes, socket, waitFor} = await openSignedInSocket()
  expect(maxMessageBytes).toBe(16 * 1024)
  const message = subscribeMessageOfBytes(maxMessageBytes, 'atLimit', docId)
  expect(Buffer.byteLength(message)).toBe(maxMessageBytes)
  socket.send(message)
  const result = await waitFor(({id, type}) => id === 'atLimit' && type === 'next')
  expect(result.payload).toEqual({data: {viewer: {id: userId}}})
  socket.close()
})

test('a message over the limit closes the socket', async () => {
  const {docId, maxMessageBytes, socket, messages} = await openSignedInSocket()
  const closeCode = new Promise<number>((resolve) =>
    socket.addEventListener('close', (event) => resolve(event.code))
  )
  socket.send(subscribeMessageOfBytes(maxMessageBytes + 1, 'overLimit', docId))
  expect(await closeCode).toBe(1006)
  expect(messages.filter(({id}) => id)).toEqual([])
})
