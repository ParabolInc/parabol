// Answers like Parabol's server: acknowledges the connection and gives every operation one result
export default class FakeGraphQLServerSocket extends EventTarget {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3
  static sentMessages: string[] = []
  readyState = FakeGraphQLServerSocket.CONNECTING
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: {code: number; reason: string}) => void) | null = null
  onerror: ((event: Event) => void) | null = null

  constructor() {
    super()
    this.addEventListener('message', (event) => this.onmessage?.(event as MessageEvent))
    setTimeout(() => {
      this.readyState = FakeGraphQLServerSocket.OPEN
      this.onopen?.()
    })
  }

  send(data: string) {
    FakeGraphQLServerSocket.sentMessages.push(data)
    const {id, type} = JSON.parse(data)
    if (type === 'connection_init') this.reply({type: 'connection_ack'})
    if (type === 'subscribe') {
      this.reply({id, type: 'next', payload: {data: {isSent: true}}})
      this.reply({id, type: 'complete'})
    }
  }

  close(code = 1000, reason = '') {
    this.readyState = FakeGraphQLServerSocket.CLOSED
    this.onclose?.({code, reason})
  }

  private reply(message: object) {
    setTimeout(() =>
      this.dispatchEvent(new MessageEvent('message', {data: JSON.stringify(message)}))
    )
  }
}
