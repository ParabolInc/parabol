import {
  MAX_SOCKET_MESSAGE_BYTES,
  TOO_LONG_TO_SEND_ERROR
} from 'parabol-client/shared/isTooLongForSocket'
import {openGraphQLSocket, persistQuery, signUp} from './common'

const VIEWER_QUERY = `
  query GraphQLWsMessageLimitViewerQuery {
    viewer {
      id
    }
  }
`

test('an operation too long for the socket fails alone and the socket keeps working', async () => {
  const {cookie, userId} = await signUp()
  const token = cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!
  const docId = await persistQuery(VIEWER_QUERY)
  const {socket, waitFor} = await openGraphQLSocket(token)
  const closeCodes: number[] = []
  socket.addEventListener('close', (event) => closeCodes.push(event.code))

  socket.send(
    JSON.stringify({
      id: 'tooLong',
      type: 'subscribe',
      payload: {query: '', docId, variables: {padding: 'x'.repeat(MAX_SOCKET_MESSAGE_BYTES)}}
    })
  )
  const tooLongMessage = await waitFor(({id}) => id === 'tooLong')
  expect(tooLongMessage).toEqual({
    id: 'tooLong',
    type: 'error',
    payload: [{message: TOO_LONG_TO_SEND_ERROR, extensions: {code: 'BAD_USER_INPUT'}}]
  })

  socket.send(JSON.stringify({id: 'viewer', type: 'subscribe', payload: {query: '', docId}}))
  const viewerMessage = await waitFor(({id, type}) => id === 'viewer' && type === 'next')
  expect(viewerMessage.payload).toEqual({data: {viewer: {id: userId}}})
  expect(socket.readyState).toBe(WebSocket.OPEN)
  expect(closeCodes).toEqual([])
  socket.close()
})
