// Answers like Parabol's server: acknowledges the connection with its limit and gives every operation one result
export default class FakeGraphQLServerSocket extends EventTarget {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3
  static ackPayload: {version?: string; maxMessageBytes?: number} = {maxMessageBytes: 16 * 1024}
  static instances: FakeGraphQLServerSocket[] = []
  static sentMessages: string[] = []
  readyState = FakeGraphQLServerSocket.CONNECTING
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: {code: number; reason: string}) => void) | null = null
  onerror: ((event: unknown) => void) | null = null

  constructor() {
    super()
    FakeGraphQLServerSocket.instances.push(this)
    this.addEventListener('message', (event) => this.onmessage?.(event as MessageEvent))
    setTimeout(() => {
      if (this.readyState !== FakeGraphQLServerSocket.CONNECTING) return
      this.readyState = FakeGraphQLServerSocket.OPEN
      this.onopen?.()
    })
  }

  send(data: string) {
    FakeGraphQLServerSocket.sentMessages.push(data)
    const {id, type} = JSON.parse(data)
    if (type === 'connection_init') {
      this.reply({type: 'connection_ack', payload: FakeGraphQLServerSocket.ackPayload})
    }
    if (type === 'subscribe') {
      this.reply({id, type: 'next', payload: {data: {isSent: true}}})
      this.reply({id, type: 'complete'})
    }
  }

  close(code = 1000, reason = '') {
    this.readyState = FakeGraphQLServerSocket.CLOSED
    this.onclose?.({code, reason})
  }

  dropConnection() {
    this.readyState = FakeGraphQLServerSocket.CLOSED
    this.onerror?.({isTrusted: true})
    this.onclose?.({code: 1006, reason: ''})
  }

  private reply(message: object) {
    setTimeout(() =>
      this.dispatchEvent(new MessageEvent('message', {data: JSON.stringify(message)}))
    )
  }
}
