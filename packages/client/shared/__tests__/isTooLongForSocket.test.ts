import {MessageType, stringifyMessage} from 'graphql-ws'
import isTooLongForSocket, {
  MAX_SOCKET_MESSAGE_BYTES,
  SUBSCRIBE_MESSAGE_WRAPPER_BYTES
} from '../isTooLongForSocket'

const MAX_OPERATION_BYTES = MAX_SOCKET_MESSAGE_BYTES - SUBSCRIBE_MESSAGE_WRAPPER_BYTES

const textEncoder = new TextEncoder()

const operationFilling = (byteCount: number, lastCharacter: string) => {
  const wrapperBytes = JSON.stringify({query: '', variables: {text: ''}}).length
  const lastCharacterBytes = textEncoder.encode(lastCharacter).byteLength
  const text = 'a'.repeat(byteCount - wrapperBytes - lastCharacterBytes) + lastCharacter
  return {query: '', variables: {text}}
}

test.each([
  ['ASCII', 'a'],
  ['a 2-byte character', 'é'],
  ['a 3-byte character', '€'],
  ['a 4-byte emoji', '😀']
])('counts %s in UTF-8 bytes up to the limit', (_name, lastCharacter) => {
  expect(isTooLongForSocket(operationFilling(MAX_OPERATION_BYTES, lastCharacter))).toBe(false)
  expect(isTooLongForSocket(operationFilling(MAX_OPERATION_BYTES + 1, lastCharacter))).toBe(true)
})

test('refuses text whose characters fit but whose bytes do not', () => {
  const text = '€'.repeat(Math.ceil(MAX_OPERATION_BYTES / 3))
  expect(JSON.stringify({text}).length).toBeLessThan(MAX_OPERATION_BYTES)
  expect(isTooLongForSocket({text})).toBe(true)
})

test('the longest operation it accepts still fits the socket once graphql-ws wraps it', () => {
  const longestOperation = operationFilling(MAX_OPERATION_BYTES, '😀')
  expect(isTooLongForSocket(longestOperation)).toBe(false)
  const message = stringifyMessage({
    id: 'i'.repeat(64),
    type: MessageType.Subscribe,
    payload: longestOperation
  })
  expect(textEncoder.encode(message).byteLength).toBeLessThanOrEqual(MAX_SOCKET_MESSAGE_BYTES)
})
