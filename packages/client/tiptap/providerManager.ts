import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
  WebSocketStatus
} from '@hocuspocus/provider'
import {IndexeddbPersistence} from 'y-indexeddb'
import * as Y from 'yjs'
import Atmosphere from '../Atmosphere'
import getTabSessionId from '../utils/getTabSessionId'

// Detaching sends the server a Close for the doc. The server has nothing open for a denied doc, so it would queue that Close
// and replay it right after a later sign-in of the doc on this socket succeeds, closing the doc again
const detachDeniedDoc = (provider: HocuspocusProvider) => {
  provider.configuration.websocketProvider.configuration.providerMap.delete(provider.effectiveName)
  provider.detach()
}

class ProviderManager {
  socket: HocuspocusProviderWebsocket | undefined = undefined
  // The socket signs its docs in as whoever the browser was signed in as when it connected
  socketViewerId: string | null = Atmosphere.current?.authObj?.sub ?? null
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
    if (!this.socket) {
      const wsProtocol = window.location.protocol.replace('http', 'ws')
      // detachesDeniedDocs tells the server this tab stops asking for a doc once it is denied
      const url = `${wsProtocol}//${window.location.host}/yjs?sessionId=${getTabSessionId()}&detachesDeniedDocs`
      this.socket = new HocuspocusProviderWebsocket({
        url
      })
    }
    return this.socket
  }
  get(documentName: string, options: {nested?: boolean} = {}) {
    const isNested = !!options.nested
    const existing = this.providers[documentName]
    if (existing) {
      if (!isNested) existing.isNestedOnly = false
      return existing.provider
    }
    const doc = new Y.Doc()
    // update the URL to match the title
    const provider = new HocuspocusProvider({
      websocketProvider: this.getSocket(),
      name: documentName,
      document: doc,
      // can remove after debugging server websocket auth on hocuspocus
      token: window.document.cookie,
      onAuthenticationFailed: ({reason}) => {
        console.log('fail', reason)
        this.authenticationFailures.set(documentName, reason)
        if (reason === 'Unauthorized') {
          const entry = this.providers[documentName]
          if (entry) {
            entry.persistence?.destroy()
            entry.persistence = undefined
          }
          // A denied doc is denied again on every reconnect, and Hocuspocus queues its awareness renewals until the socket resets.
          // When it is the socket's only doc, the server closes the socket each minute & the tab reconnects forever
          detachDeniedDoc(provider)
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
    provider.attach()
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
    if (!provider.isAttached) {
      this.retryDeniedDoc(documentName)
      return
    }
    if (provider.configuration.websocketProvider.status !== WebSocketStatus.Connected) return
    this.authenticationFailures.delete(documentName)
    provider.sendToken().then(() => provider.startSync())
  }
  // a denied doc is detached, so attaching it signs it in again once the socket is open
  private retryDeniedDoc(documentName: string) {
    this.authenticationFailures.delete(documentName)
    this.providers[documentName]!.provider.attach()
  }
  register(documentName: string, options: {nested?: boolean} = {}) {
    const provider = this.get(documentName, options)
    this.providers[documentName]!.count++
    // A denied page that opens again gets one more try. A denied synced block waits for access to come back,
    // and a denied meeting stays detached, since its cards register it again each time they scroll back on screen
    const isPageOpening = !options.nested && documentName.startsWith('page:')
    if (!provider.isAttached && isPageOpening) this.retryDeniedDoc(documentName)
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

  // A sign-in, or a sign-in as someone else, reconnects the socket so its docs sign in as the new account,
  // and each doc the old account was denied gets one more try. An ordinary reconnect retries none of them
  followViewer(viewerId: string | null) {
    if (viewerId === this.socketViewerId) return
    this.socketViewerId = viewerId
    const {socket} = this
    if (!viewerId || !socket) return
    const retryDeniedDocs = () => {
      socket.off('open', retryDeniedDocs)
      Object.entries(this.providers).forEach(([documentName, {provider}]) => {
        if (!provider.isAttached) this.retryDeniedDoc(documentName)
      })
    }
    socket.on('open', retryDeniedDocs)
    socket.webSocket?.close()
  }

  destroy(documentName: string) {
    const prevProviderEntry = this.providers[documentName!]
    if (!prevProviderEntry) return
    if (prevProviderEntry.count === 0) {
      prevProviderEntry.provider.destroy()
      delete this.providers[documentName!]
      this.authenticationFailures.delete(documentName)
    }
  }

  close() {
    const entries = Object.values(this.providers)
    this.providers = {}
    this.authenticationFailures.clear()
    entries.forEach((e) => e.provider.destroy())
    return Promise.all(entries.map((e) => e.persistence?.clearData()))
  }
}

export const providerManager = new ProviderManager()
Atmosphere.closeHandlers.add(() => providerManager.close())
Atmosphere.current?.eventEmitter.on('authChanged', () => {
  providerManager.followViewer(Atmosphere.current?.authObj?.sub ?? null)
})
