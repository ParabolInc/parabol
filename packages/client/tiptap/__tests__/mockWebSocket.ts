import {providerManager} from '../providerManager'

// Exercise Hocuspocus' real provider map, listeners, attach and detach, without network I/O.
class MockWebSocket {
  addEventListener() {}
  removeEventListener() {}
  close = jest.fn()
}

const originalWebSocket = globalThis.WebSocket
beforeAll(() => {
  globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket
})
afterEach(() => {
  providerManager.socket?.destroy()
  providerManager.socket = undefined
})
afterAll(() => {
  globalThis.WebSocket = originalWebSocket
})
