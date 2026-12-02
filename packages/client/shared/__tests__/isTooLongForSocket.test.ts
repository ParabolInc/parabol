import isTooLongForSocket, {MAX_SOCKET_MESSAGE_BYTES} from '../isTooLongForSocket'

const textEncoder = new TextEncoder()

const messageOfBytes = (byteCount: number, lastCharacter: string) =>
  'a'.repeat(byteCount - textEncoder.encode(lastCharacter).byteLength) + lastCharacter

test.each([
  ['ASCII', 'a'],
  ['a 2-byte character', 'é'],
  ['a 3-byte character', '€'],
  ['a 4-byte emoji', '😀']
])('counts %s in UTF-8 bytes up to the limit', (_name, lastCharacter) => {
  expect(isTooLongForSocket(messageOfBytes(MAX_SOCKET_MESSAGE_BYTES, lastCharacter))).toBe(false)
  expect(isTooLongForSocket(messageOfBytes(MAX_SOCKET_MESSAGE_BYTES + 1, lastCharacter))).toBe(true)
})

test('refuses a message whose characters fit but whose bytes do not', () => {
  const message = '€'.repeat(Math.ceil(MAX_SOCKET_MESSAGE_BYTES / 3) + 1)
  expect(message.length).toBeLessThan(MAX_SOCKET_MESSAGE_BYTES)
  expect(isTooLongForSocket(message)).toBe(true)
})
