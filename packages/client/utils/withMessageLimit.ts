import {MessageType, parseMessage, stringifyMessage} from 'graphql-ws'
import isTooLongForSocket, {TOO_LONG_TO_SEND_ERROR} from '../shared/isTooLongForSocket'

// The server closes a socket that sends a message over the limit, so an operation that long fails here instead
const withMessageLimit = (BaseWebSocket: typeof WebSocket) =>
  class MessageLimitedWebSocket extends BaseWebSocket {
    send(data: Parameters<WebSocket['send']>[0]) {
      const message =
        typeof data === 'string' && isTooLongForSocket(data) ? parseMessage(data) : undefined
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
