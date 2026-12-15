import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
  WebSocketStatus
} from '@hocuspocus/provider'
import {IndexeddbPersistence} from 'y-indexeddb'
import * as Y from 'yjs'
import Atmosphere from '../Atmosphere'
import getTabSessionId from '../utils/getTabSessionId'

class ProviderManager {
  socket: HocuspocusProviderWebsocket | undefined = undefined
  providers: Record<
    string,
    {
      count: number
      provider: HocuspocusProvider
      persistence?: IndexeddbPersistence
      isNestedOnly: boolean
    }
  > = {}
  authenticationFailures = new Map<string, string>()
  getAuthenticationFailure(documentName: string) {
    return this.authenticationFailures.get(documentName)
  }
  getSocket() {
    if (this.socket) return this.socket
    const wsProtocol = window.location.protocol.replace('http', 'ws')
    const url = `${wsProtocol}//${window.location.host}/yjs?sessionId=${getTabSessionId()}`
    const socket = new HocuspocusProviderWebsocket({url})
    this.socket = socket

    // The server reads the cookie at upgrade. A different viewer needs a fresh socket.
    const atmosphere = Atmosphere.current
    let viewerId = atmosphere?.authObj?.sub
    const retryDenied = () => {
      socket.off('open', retryDenied)
      for (const {provider} of Object.values(this.providers)) {
        if (!provider.isAttached) this.attach(provider)
      }
    }
    atmosphere?.eventEmitter.on('authChanged', () => {
      const nextId = atmosphere.authObj?.sub
      if (viewerId === nextId) return
      viewerId = nextId
      if (!viewerId) return
      if (!socket.shouldConnect) return retryDenied()
      socket.on('open', retryDenied)
      socket.webSocket?.close()
    })
    return socket
  }
  get(documentName: string, options: {nested?: boolean} = {}) {
    const isNested = !!options.nested
    const existing = this.providers[documentName]
    if (existing) {
      if (!isNested) existing.isNestedOnly = false
      return existing.provider
    }
    const doc = new Y.Doc()
    const provider = new HocuspocusProvider({
      websocketProvider: this.getSocket(),
      name: documentName,
      document: doc,
      // can remove after debugging server websocket auth on hocuspocus
      token: window.document.cookie,
      onAuthenticationFailed: ({reason}) => {
        this.authenticationFailures.set(documentName, reason)
        if (reason === 'Unauthorized') {
          const entry = this.providers[documentName]
          if (entry) {
            entry.persistence?.destroy()
            entry.persistence = undefined
          }
          // A normal detach sends Close, which the server queues and replays on the next grant.
          const {websocketProvider: socket} = provider.configuration
          socket.configuration.providerMap.delete(provider.effectiveName)
          provider.detach()
          this.disconnectIfIdle()
        }
        if (reason === 'InvalidDocument') {
          // The documentName they passed in cannot exist (DBID out of bounds)
          window.indexedDB.deleteDatabase(documentName)
          if (!this.providers[documentName]?.isNestedOnly) window.location.href = '/'
        }
        if (reason === 'Unauthenticated') {
          Atmosphere.current?.invalidateSession(reason)
        }
      }
    })
    this.attach(provider)
    this.providers[documentName] = {count: 0, provider, isNestedOnly: isNested}
    // a render React throws away never registers, so collect the provider unless something does
    setTimeout(() => {
      this.destroy(documentName)
    }, 10000)
    if (documentName.startsWith('page:')) {
      provider.on('close', ({event}: {event: {reason: string}}) => {
        if (event.reason === 'AccessChanged') this.reauthenticate(documentName)
      })
      provider.on('authenticated', ({scope}: {scope: string}) => {
        this.authenticationFailures.delete(documentName)
        const entry = this.providers[documentName]
        if (!entry) return
        if (scope === 'readonly') {
          entry.persistence?.destroy()
          entry.persistence = undefined
        } else if (!entry.persistence) {
          entry.persistence = new IndexeddbPersistence(documentName, doc)
        }
      })
    }
    return provider
  }
  reauthenticate(documentName: string) {
    const entry = this.providers[documentName]
    if (!entry) return
    const {provider} = entry
    if (!provider.isAttached) return this.attach(provider)
    if (provider.configuration.websocketProvider.status !== WebSocketStatus.Connected) return
    this.authenticationFailures.delete(documentName)
    provider.sendToken().then(() => provider.startSync())
  }
  private disconnectIfIdle() {
    if (this.socket?.configuration.providerMap.size === 0) this.socket.disconnect()
  }
  private attach(provider: HocuspocusProvider) {
    this.authenticationFailures.delete(provider.configuration.name)
    // attach connects a disconnected socket when shouldConnect is set.
    provider.configuration.websocketProvider.shouldConnect = true
    provider.attach()
  }
  register(documentName: string, options: {nested?: boolean} = {}) {
    const provider = this.get(documentName, options)
    this.providers[documentName]!.count++
    // Retry an explicit page open. Scrolling a meeting card or a synced block into view can happen repeatedly.
    if (!provider.isAttached && !options.nested && documentName.startsWith('page:')) {
      this.attach(provider)
    }
    return provider
  }
  unregister(documentName: string | undefined, delay = 10000) {
    const prevProviderEntry = this.providers[documentName!]
    if (!prevProviderEntry) return
    if (--prevProviderEntry.count === 0) {
      setTimeout(() => {
        this.destroy(documentName!)
      }, delay)
    }
  }

  async withDoc(
    documentName: string,
    callbackFn: (provider: HocuspocusProvider) => void | Promise<void>
  ) {
    const provider = this.register(documentName)
    const stopWaiting = () => {
      provider.off('synced', callAndComplete)
      provider.off('authenticationFailed', giveUp)
    }
    // synced fires again after every reconnect
    const callAndComplete = async () => {
      stopWaiting()
      try {
        await callbackFn(provider)
      } finally {
        this.unregister(documentName)
      }
    }
    const giveUp = () => {
      stopWaiting()
      this.unregister(documentName)
    }
    if (provider.synced) {
      callAndComplete()
    } else {
      provider.on('synced', callAndComplete)
      provider.on('authenticationFailed', giveUp)
    }
  }

  openSynced(documentName: string, timeoutMs: number) {
    return new Promise<HocuspocusProvider | null>((resolve) => {
      const provider = this.register(documentName, {nested: true})
      if (!provider.isAttached) {
        this.unregister(documentName)
        return resolve(null)
      }
      if (provider.synced) {
        resolve(provider)
        return
      }
      const settle = (result: HocuspocusProvider | null) => {
        clearTimeout(timer)
        provider.off('synced', onSynced)
        provider.off('authenticationFailed', onFailed)
        if (!result) this.unregister(documentName)
        resolve(result)
      }
      const onSynced = () => settle(provider)
      const onFailed = () => settle(null)
      const timer = setTimeout(() => settle(null), timeoutMs)
      provider.on('synced', onSynced)
      provider.on('authenticationFailed', onFailed)
    })
  }

  destroy(documentName: string) {
    const prevProviderEntry = this.providers[documentName!]
    if (!prevProviderEntry) return
    if (prevProviderEntry.count === 0) {
      prevProviderEntry.provider.destroy()
      this.disconnectIfIdle()
      delete this.providers[documentName!]
      this.authenticationFailures.delete(documentName)
    }
  }

  close() {
    const entries = Object.values(this.providers)
    this.providers = {}
    this.authenticationFailures.clear()
    entries.forEach((e) => e.provider.destroy())
    this.disconnectIfIdle()
    return Promise.all(entries.map((e) => e.persistence?.clearData()))
  }
}

export const providerManager = new ProviderManager()
Atmosphere.closeHandlers.add(() => providerManager.close())
