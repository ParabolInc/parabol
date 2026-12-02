import {createClient, MessageType, type SubscribePayload, stringifyMessage} from 'graphql-ws'
import withMessageLimit, {TOO_LONG_TO_SEND_ERROR} from '../withMessageLimit'
import FakeGraphQLServerSocket from './FakeGraphQLServerSocket'

const MAX_MESSAGE_BYTES = 16 * 1024
const textEncoder = new TextEncoder()
const tooLongError = [{message: TOO_LONG_TO_SEND_ERROR, extensions: {code: 'BAD_USER_INPUT'}}]
const sentResult = {result: {data: {isSent: true}}}

// a payload that graphql-ws sends as a message of exactly byteCount bytes, ending in lastCharacter
const payloadForMessageOf = (byteCount: number, id: string, lastCharacter = '€') => {
  const messageBytes = (text: string) =>
    textEncoder.encode(
      stringifyMessage({id, type: MessageType.Subscribe, payload: {query: '', variables: {text}}})
    ).byteLength
  const text = `${'a'.repeat(byteCount - messageBytes(lastCharacter))}${lastCharacter}`
  return {query: '', variables: {text}}
}

const sentSubscribeIds = () =>
  FakeGraphQLServerSocket.sentMessages
    .map((message) => JSON.parse(message))
    .filter(({type}) => type === 'subscribe')
    .map(({id}) => id)

const connect = (ids: string[], closeCodes: number[], lazy = false) =>
  createClient({
    url: 'ws://fake',
    webSocketImpl: withMessageLimit(FakeGraphQLServerSocket as unknown as typeof WebSocket),
    lazy,
    generateID: () => ids.shift()!,
    on: {
      closed: (event) => {
        closeCodes.push((event as CloseEvent).code)
      }
    }
  })

const run = (client: ReturnType<typeof createClient>, payload: SubscribePayload) =>
  new Promise((resolve) => {
    client.subscribe(payload, {
      next: (result) => resolve({result}),
      error: (error) => resolve({error}),
      complete: () => {}
    })
  })

beforeEach(() => {
  FakeGraphQLServerSocket.ackPayload = {maxMessageBytes: MAX_MESSAGE_BYTES}
  FakeGraphQLServerSocket.sentMessages = []
})

test.each([
  ['ASCII', 'a'],
  ['a 2-byte character', 'é'],
  ['a 3-byte character', '€'],
  ['a 4-byte emoji', '😀']
])(
  'ending in %s, sends a message at the limit the server gave and fails one a byte over',
  async (_name, lastCharacter) => {
    const closeCodes: number[] = []
    const client = connect(['atLimit', 'overLimit', 'afterRefusal'], closeCodes)
    const atLimit = payloadForMessageOf(MAX_MESSAGE_BYTES, 'atLimit', lastCharacter)
    const overLimit = payloadForMessageOf(MAX_MESSAGE_BYTES + 1, 'overLimit', lastCharacter)
    expect(await run(client, atLimit)).toEqual(sentResult)
    expect(await run(client, overLimit)).toEqual({error: tooLongError})
    expect(await run(client, {query: ''})).toEqual(sentResult)
    expect(sentSubscribeIds()).toEqual(['atLimit', 'afterRefusal'])
    expect(closeCodes).toEqual([])
    await client.dispose()
  }
)

test('fails an operation over the limit that was waiting for the connection', async () => {
  const client = connect(['overLimit'], [])
  const overLimit = payloadForMessageOf(MAX_MESSAGE_BYTES + 1, 'overLimit')
  expect(await run(client, overLimit)).toEqual({error: tooLongError})
  expect(sentSubscribeIds()).toEqual([])
  await client.dispose()
})

test('sends anything when the server gives no limit', async () => {
  FakeGraphQLServerSocket.ackPayload = {}
  const client = connect(['long'], [])
  expect(await run(client, payloadForMessageOf(MAX_MESSAGE_BYTES * 2, 'long'))).toEqual(sentResult)
  expect(sentSubscribeIds()).toEqual(['long'])
  await client.dispose()
})

test('lets graphql-ws finish a refused operation, so an idle lazy socket still closes', async () => {
  const closeCodes: number[] = []
  const client = connect(['overLimit'], closeCodes, true)
  const overLimit = payloadForMessageOf(MAX_MESSAGE_BYTES + 1, 'overLimit')
  expect(await run(client, overLimit)).toEqual({error: tooLongError})
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(closeCodes).toEqual([1000])
  await client.dispose()
})
