import {MessageType, stringifyMessage} from 'graphql-ws'
import readSubscribeId from '../readSubscribeId'

const toArrayBuffer = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer

const longContent = 'x'.repeat(20_000)

test('reads the id of a subscribe message the way graphql-ws writes it', () => {
  const message = stringifyMessage({
    id: '42',
    type: MessageType.Subscribe,
    payload: {query: '', variables: {content: longContent}}
  })
  expect(readSubscribeId(toArrayBuffer(message))).toBe('42')
})

test('reads the id from the start of a message without parsing the rest', () => {
  const unfinishedMessage = `{"id":"7","type":"subscribe","payload":{"variables":{"content":"${longContent}`
  expect(() => JSON.parse(unfinishedMessage)).toThrow()
  expect(readSubscribeId(toArrayBuffer(unfinishedMessage))).toBe('7')
})

test('finds no id in anything else', () => {
  const ping = stringifyMessage({type: MessageType.Ping, payload: {content: longContent}})
  const typeFirst = JSON.stringify({type: 'subscribe', id: '1', payload: {query: longContent}})
  const longId = stringifyMessage({
    id: 'i'.repeat(65),
    type: MessageType.Subscribe,
    payload: {query: longContent}
  })
  expect(readSubscribeId(toArrayBuffer(ping))).toBeUndefined()
  expect(readSubscribeId(toArrayBuffer(typeFirst))).toBeUndefined()
  expect(readSubscribeId(toArrayBuffer(longId))).toBeUndefined()
  expect(readSubscribeId(toArrayBuffer(longContent))).toBeUndefined()
})
