// The longest message the GraphQL socket takes. uWebSockets.js closes a socket on any message longer than
// WebSocketBehavior.maxPayloadLength, which defaults to 16 * 1024 (declared in uWebSockets.js v20.67.0 index.d.ts).
// wsHandler.ts sets maxPayloadLength from this, and the client fails an operation longer than this without sending it
export const MAX_SOCKET_MESSAGE_BYTES = 16 * 1024
