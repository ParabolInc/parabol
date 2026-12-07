import type {WebSocket} from 'uWebSockets.js'
import type {Extra} from 'graphql-ws/use/uWebSockets'
import type {HocusPocusSocketData} from './hocusPocusHandler'

// not keyed by socketId, because a client picks its own and can give two sockets the same one
export const activeClients = new Set<Extra>()
export const activeYjsSockets = new Set<WebSocket<HocusPocusSocketData>>()
