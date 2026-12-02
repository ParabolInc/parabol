import isTooLongForSocket, {MAX_SOCKET_MESSAGE_BYTES} from '../isTooLongForSocket'

const wrapperBytes = JSON.stringify({text: ''}).length

const textFillingBytes = (byteCount: number, lastCharacter: string) =>
  'a'.repeat(byteCount - wrapperBytes - new TextEncoder().encode(lastCharacter).byteLength) +
  lastCharacter

test.each([
  ['ASCII', 'a'],
  ['a 2-byte character', 'é'],
  ['a 3-byte character', '€'],
  ['a 4-byte emoji', '😀']
])('counts %s in UTF-8 bytes up to the limit', (_name, lastCharacter) => {
  const textAtLimit = textFillingBytes(MAX_SOCKET_MESSAGE_BYTES, lastCharacter)
  const textOverLimit = textFillingBytes(MAX_SOCKET_MESSAGE_BYTES + 1, lastCharacter)
  expect(isTooLongForSocket({text: textAtLimit})).toBe(false)
  expect(isTooLongForSocket({text: textOverLimit})).toBe(true)
})

test('refuses text whose characters fit but whose bytes do not', () => {
  const text = '€'.repeat(Math.ceil(MAX_SOCKET_MESSAGE_BYTES / 3))
  expect(JSON.stringify({text}).length).toBeLessThan(MAX_SOCKET_MESSAGE_BYTES)
  expect(isTooLongForSocket({text})).toBe(true)
})
