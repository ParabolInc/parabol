import {createSchema, createYoga} from 'graphql-yoga'
import {useSocketSubscriptions} from '../useSocketSubscriptions'

const subscribeToEvents = jest.fn(async function* () {
  yield {event: 'delivered'}
})
// stands in for the plugins after it, like the error logging that starts a trace span
const laterPluginSubscribe = jest.fn()

const yoga = createYoga({
  schema: createSchema({
    typeDefs: 'type Query { ok: Boolean } type Subscription { event: String }',
    resolvers: {Subscription: {event: {subscribe: subscribeToEvents}}}
  }),
  plugins: [useSocketSubscriptions, {onSubscribe: laterPluginSubscribe}]
})

// the first event of yoga's server-sent event stream
const subscribe = async (serverContext: {socketId?: string}) => {
  const response = await yoga.fetch(
    'http://localhost/graphql',
    {
      method: 'POST',
      headers: {'content-type': 'application/json', accept: 'text/event-stream'},
      body: JSON.stringify({query: 'subscription Events { event }'})
    },
    serverContext
  )
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let stream = ''
  let event: RegExpMatchArray | null = null
  while (!event) {
    const {value, done} = await reader.read()
    if (done) break
    stream += decoder.decode(value)
    event = stream.match(/^data: (\{.*\})$/m)
  }
  await reader.cancel()
  return JSON.parse(event![1]!)
}

test('refuses a subscription that is not on a websocket before any later plugin sees it', async () => {
  expect(await subscribe({})).toEqual({
    errors: [
      {
        message: 'Subscriptions are only available over a websocket',
        extensions: {code: 'BAD_USER_INPUT'}
      }
    ]
  })
  expect(laterPluginSubscribe).not.toHaveBeenCalled()
  expect(subscribeToEvents).not.toHaveBeenCalled()
})

test('starts a subscription on a websocket', async () => {
  expect(await subscribe({socketId: 'socket1'})).toEqual({data: {event: 'delivered'}})
  expect(laterPluginSubscribe).toHaveBeenCalledTimes(1)
})
