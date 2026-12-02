import {MessageType, parseMessage, stringifyMessage} from 'graphql-ws'

export const TOO_LONG_TO_SEND_ERROR = 'This is too long to send. Shorten it and try again.'

const textEncoder = new TextEncoder()

// The server closes a socket that sends a message longer than uWebSockets.js's maxPayloadLength (set in wsHandler.ts)
// and says how long that is in connection_ack, so an operation that long fails here instead. An older server doesn't say
const withMessageLimit = (BaseWebSocket: typeof WebSocket) =>
  class MessageLimitedWebSocket extends BaseWebSocket {
    maxMessageBytes: number | undefined

    constructor(...args: ConstructorParameters<typeof WebSocket>) {
      super(...args)
      const readMaxMessageBytes = (event: MessageEvent) => {
        const message = parseMessage(event.data)
        if (message.type !== MessageType.ConnectionAck) return
        this.removeEventListener('message', readMaxMessageBytes)
        const maxMessageBytes = message.payload?.maxMessageBytes
        if (typeof maxMessageBytes === 'number') this.maxMessageBytes = maxMessageBytes
      }
      // added before graphql-ws sets onmessage, because a browser runs microtasks between listeners
      // and graphql-ws would send its first operation before a later listener read the limit
      this.addEventListener('message', readMaxMessageBytes)
    }

    send(data: Parameters<WebSocket['send']>[0]) {
      const isTooLong =
        typeof data === 'string' &&
        this.maxMessageBytes !== undefined &&
        textEncoder.encode(data).byteLength > this.maxMessageBytes
      const message = isTooLong ? parseMessage(data) : undefined
      if (message?.type !== MessageType.Subscribe) {
        super.send(data)
        return
      }
      const errorMessage = stringifyMessage({
        id: message.id,
        type: MessageType.Error,
        payload: [{message: TOO_LONG_TO_SEND_ERROR, extensions: {code: 'BAD_USER_INPUT'}}]
      })
      // graphql-ws finishes setting up the operation after send returns
      queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', {data: errorMessage})))
    }
  }

export default withMessageLimit
