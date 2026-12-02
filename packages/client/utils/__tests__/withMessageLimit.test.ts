import {createClient, MessageType, type SubscribePayload, stringifyMessage} from 'graphql-ws'
import {MAX_SOCKET_MESSAGE_BYTES, TOO_LONG_TO_SEND_ERROR} from '../../shared/isTooLongForSocket'
import withMessageLimit from '../withMessageLimit'
import FakeGraphQLServerSocket from './FakeGraphQLServerSocket'

const textEncoder = new TextEncoder()

// a payload that graphql-ws sends as a message of exactly byteCount bytes, ending in a 3-byte character
const payloadForMessageOf = (byteCount: number, id: string) => {
  const messageBytes = (text: string) =>
    textEncoder.encode(
      stringifyMessage({id, type: MessageType.Subscribe, payload: {query: '', variables: {text}}})
    ).byteLength
  const text = `${'a'.repeat(byteCount - messageBytes('€'))}€`
  return {query: '', variables: {text}}
}

const sentSubscribeIds = () =>
  FakeGraphQLServerSocket.sentMessages
    .map((message) => JSON.parse(message))
    .filter(({type}) => type === 'subscribe')
    .map(({id}) => id)

beforeEach(() => {
  FakeGraphQLServerSocket.sentMessages = []
})

test('sends a message at the limit and fails one a byte over without sending it or closing', async () => {
  const ids = ['atLimit', 'overLimit', 'afterRefusal']
  let closeCount = 0
  const client = createClient({
    url: 'ws://fake',
    webSocketImpl: withMessageLimit(FakeGraphQLServerSocket as unknown as typeof WebSocket),
    lazy: false,
    generateID: () => ids.shift()!,
    on: {
      closed: () => {
        closeCount++
      }
    }
  })
  const run = (payload: SubscribePayload) =>
    new Promise((resolve) => {
      client.subscribe(payload, {
        next: (result) => resolve({result}),
        error: (error) => resolve({error}),
        complete: () => {}
      })
    })

  const isSent = {result: {data: {isSent: true}}}
  expect(await run(payloadForMessageOf(MAX_SOCKET_MESSAGE_BYTES, 'atLimit'))).toEqual(isSent)
  expect(await run(payloadForMessageOf(MAX_SOCKET_MESSAGE_BYTES + 1, 'overLimit'))).toEqual({
    error: [{message: TOO_LONG_TO_SEND_ERROR, extensions: {code: 'BAD_USER_INPUT'}}]
  })
  expect(await run({query: ''})).toEqual(isSent)
  expect(sentSubscribeIds()).toEqual(['atLimit', 'afterRefusal'])
  expect(closeCount).toBe(0)
  await client.dispose()
})

test('lets graphql-ws finish a refused operation, so an idle lazy socket still closes', async () => {
  const closeCodes: number[] = []
  const client = createClient({
    url: 'ws://fake',
    webSocketImpl: withMessageLimit(FakeGraphQLServerSocket as unknown as typeof WebSocket),
    on: {
      closed: (event) => {
        closeCodes.push((event as CloseEvent).code)
      }
    }
  })
  const error = await new Promise((resolve) => {
    client.subscribe(payloadForMessageOf(MAX_SOCKET_MESSAGE_BYTES + 1, '1'), {
      next: () => {},
      error: resolve,
      complete: () => {}
    })
  })
  expect(error).toEqual([{message: TOO_LONG_TO_SEND_ERROR, extensions: {code: 'BAD_USER_INPUT'}}])
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(closeCodes).toEqual([1000])
  await client.dispose()
})
