import {HOST, PROTOCOL, persistQuery, signUp, subscribeToNotifications} from './common'

const NOTIFICATION_SUBSCRIPTION = `
  subscription GraphQLWsUnknownDocIdNotificationSubscription {
    notificationSubscription {
      fieldName
    }
  }
`

const VIEWER_QUERY = `
  query GraphQLWsUnknownDocIdViewerQuery {
    viewer {
      id
    }
  }
`

test('an unknown docId fails only its own operation, with the error HTTP gives', async () => {
  const {cookie, userId} = await signUp()
  const token = cookie.split('__Host-Http-authToken=')[1]!.split(';')[0]!
  const {socket, waitFor} = await subscribeToNotifications(token, NOTIFICATION_SUBSCRIPTION)
  const runOperation = (id: string, docId: string) => {
    socket.send(JSON.stringify({id, type: 'subscribe', payload: {query: '', docId}}))
    return waitFor((message: {type: string; id?: string}) => message.id === id)
  }

  const unknownDocId = 'q_unknownDocId'
  const failure = await runOperation('unknown', unknownDocId)
  const httpResponse = await fetch(`${PROTOCOL}://${HOST}/graphql`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({docId: unknownDocId})
  })
  const {errors} = await httpResponse.json()
  expect(errors).toEqual([
    expect.objectContaining({extensions: {code: 'PERSISTED_QUERY_NOT_IN_LIST'}})
  ])
  expect(failure).toEqual({id: 'unknown', type: 'error', payload: errors})

  const result = await runOperation('known', await persistQuery(VIEWER_QUERY))
  expect(result.payload).toEqual({data: {viewer: {id: userId}}})
  socket.close()
})
