// The longest message the GraphQL socket takes. The server closes a socket that sends a longer one
export const MAX_SOCKET_MESSAGE_BYTES = 16 * 1024

export const TOO_LONG_TO_SEND_ERROR = 'This is too long to send. Shorten it and try again.'

const textEncoder = new TextEncoder()

const isTooLongForSocket = (message: string) =>
  textEncoder.encode(message).byteLength > MAX_SOCKET_MESSAGE_BYTES

export default isTooLongForSocket
