import {HOST, PROTOCOL, persistQuery, sendPublic, signUp} from './common'

const NOTIFICATION_SUBSCRIPTION = `
  subscription HTTPNotificationSubscription {
    notificationSubscription {
      fieldName
    }
  }
`

const SIGN_OUT_MUTATION = `
  mutation SignOut {
    signOut
  }
`

const VIEWER_QUERY = `
  query Viewer {
    viewer {
      id
    }
  }
`

// every event of a server-sent event stream. A subscription that started would keep it open, so the timeout fails the test
const subscribeOverHTTP = async (cookie: string) => {
  const docId = await persistQuery(NOTIFICATION_SUBSCRIPTION)
  const response = await fetch(`${PROTOCOL}://${HOST}/graphql`, {
    method: 'POST',
    headers: {accept: 'text/event-stream', 'content-type': 'application/json', cookie},
    body: JSON.stringify({docId}),
    signal: AbortSignal.timeout(3000)
  })
  const stream = await response.text()
  return [...stream.matchAll(/^event: (\w+)\ndata: ?(.*)$/gm)].map(([, event, data]) => ({
    event,
    data: data ? JSON.parse(data) : null
  }))
}

const refusedSubscription = [
  {
    event: 'next',
    data: {errors: [expect.objectContaining({extensions: {code: 'BAD_USER_INPUT'}})]}
  },
  {event: 'complete', data: null}
]

test('a signed-in viewer cannot subscribe over HTTP', async () => {
  const {cookie} = await signUp()
  expect(await subscribeOverHTTP(cookie)).toEqual(refusedSubscription)
})

test('a signed-out session cannot subscribe over HTTP', async () => {
  const {cookie} = await signUp()
  await sendPublic({query: SIGN_OUT_MUTATION, cookie})
  const viewerAfterSignOut = await sendPublic({query: VIEWER_QUERY, cookie})
  expect(viewerAfterSignOut.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED')
  expect(await subscribeOverHTTP(cookie)).toEqual(refusedSubscription)
})
