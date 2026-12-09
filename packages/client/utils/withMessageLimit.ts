import {MessageType, parseMessage, stringifyMessage} from 'graphql-ws'
import {MAX_SOCKET_MESSAGE_BYTES} from '../shared/maxSocketMessageBytes'

export const TOO_LONG_TO_SEND_ERROR = 'This is too long to send. Shorten it and try again.'

const textEncoder = new TextEncoder()

const withMessageLimit = (BaseWebSocket: typeof WebSocket) =>
  class MessageLimitedWebSocket extends BaseWebSocket {
    send(data: Parameters<WebSocket['send']>[0]) {
      const isTooLong =
        typeof data === 'string' && textEncoder.encode(data).byteLength > MAX_SOCKET_MESSAGE_BYTES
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
