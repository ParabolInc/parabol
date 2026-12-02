// Answers like Parabol's server: acknowledges the connection with its limit and gives every operation one result.
// Messages reach their listeners the way a browser delivers them, with microtasks run after each listener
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
  onclose: ((event: {code: number; reason: string}) => void) | null = null
  onerror: ((event: unknown) => void) | null = null
  private messageListeners: EventListener[] = []
  private messageHandler: ((event: MessageEvent) => void) | null = null

  constructor() {
    super()
    FakeGraphQLServerSocket.instances.push(this)
    setTimeout(() => {
      if (this.readyState !== FakeGraphQLServerSocket.CONNECTING) return
      this.readyState = FakeGraphQLServerSocket.OPEN
      this.onopen?.()
    })
  }

  // like a browser, onmessage takes its place among the listeners when it is first set
  get onmessage() {
    return this.messageHandler
  }

  set onmessage(handler) {
    if (handler && !this.messageHandler) {
      this.messageListeners.push((event) => this.messageHandler?.(event as MessageEvent))
    }
    this.messageHandler = handler
  }

  addEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
    if (type !== 'message' || typeof listener !== 'function') {
      super.addEventListener(type, listener)
      return
    }
    this.messageListeners.push(listener)
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
    if (type !== 'message') {
      super.removeEventListener(type, listener)
      return
    }
    this.messageListeners = this.messageListeners.filter((existing) => existing !== listener)
  }

  // a dispatch from script runs every listener before any microtask
  dispatchEvent(event: Event) {
    if (event.type !== 'message') return super.dispatchEvent(event)
    ;[...this.messageListeners].forEach((listener) => listener(event))
    return true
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
    setTimeout(async () => {
      const event = new MessageEvent('message', {data: JSON.stringify(message)})
      for (const listener of [...this.messageListeners]) {
        listener(event)
        await new Promise((resolve) => setTimeout(resolve))
      }
    })
  }
}
