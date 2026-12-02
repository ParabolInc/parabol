// The most the GraphQL socket has ever taken in one message: the uWebSockets.js default
export const MAX_SOCKET_MESSAGE_BYTES = 16 * 1024

// Room for graphql-ws's {"id":"…","type":"subscribe","payload":…} around an operation whose id is up to 64 characters
export const SUBSCRIBE_MESSAGE_WRAPPER_BYTES = 128

export const TOO_LONG_TO_SEND_ERROR = 'This is too long to send. Shorten it and try again.'

const textEncoder = new TextEncoder()

const isTooLongForSocket = (operation: object) =>
  textEncoder.encode(JSON.stringify(operation)).byteLength >
  MAX_SOCKET_MESSAGE_BYTES - SUBSCRIBE_MESSAGE_WRAPPER_BYTES

export default isTooLongForSocket
