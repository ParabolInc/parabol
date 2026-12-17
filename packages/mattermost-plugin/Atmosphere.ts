import type {GlobalState} from '@mattermost/types/store'
import type {AnyAction, Store} from '@reduxjs/toolkit'
import {Client4} from 'mattermost-redux/client'
import type {Variables} from 'react-relay'
import {
  Environment,
  Network,
  Observable,
  RecordSource,
  RelayFeatureFlags,
  type RelayFieldLogger,
  Store as RelayModernStore,
  type RequestParameters
} from 'relay-runtime'
import getPluginGraphQLRequest from './getPluginGraphQLRequest'
import PluginRequestError from './PluginRequestError'
import {login as onLogin, parabolDisconnected} from './reducers'
import {authToken as getAuthToken, isAuthorized, isOAuthMode} from './selectors'

RelayFeatureFlags.ENABLE_RELAY_RESOLVERS = true

type State = {
  serverUrl: string
  store: Store<GlobalState, AnyAction>
}

const fetchGraphQL = (state: State) => (params: RequestParameters, variables: Variables) => {
  return Observable.create((sink) => {
    const {serverUrl, store} = state
    const isOAuth = isOAuthMode(store.getState())
    const authToken = getAuthToken(store.getState())
    const {path, headers, body} = getPluginGraphQLRequest(params, variables, isOAuth, authToken)
    const response = fetch(
      serverUrl + path,
      Client4.getOptions({
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          ...headers
        },
        body: JSON.stringify(body)
      })
    )

    response
      .then(async (data) => {
        const json = await data.json()
        if (isOAuth && !data.ok && typeof json?.error === 'string') {
          if (data.status === 401 && json.error === 'not_connected') {
            store.dispatch(parabolDisconnected())
          }
          throw new PluginRequestError(data.status, json.error)
        }
        sink.next(json)
        sink.complete()
      })
      .catch((error) => {
        sink.error(error)
        sink.complete()
      })
  })
}

const login = (state: State) => async () => {
  const {serverUrl, store} = state
  if (isOAuthMode(store.getState())) {
    return isAuthorized(store.getState())
  }
  const response = await fetch(
    serverUrl + '/login',
    Client4.getOptions({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    })
  )
  const body = await response.json()
  store.dispatch(onLogin(body.authToken))
  return !!body.authToken
}

const relayFieldLogger: RelayFieldLogger = (event) => {
  if (event.kind === 'relay_resolver.error') {
    console.warn(`Resolver error encountered in ${event.owner}.${event.fieldPath}`)
    console.warn(event.error)
  }
}

export type ResolverContext = {
  serverUrl: string
  store: Store<GlobalState, AnyAction>
}

export class Atmosphere extends Environment {
  state: State
  login: () => Promise<boolean>

  constructor(serverUrl: string, reduxStore: Store<GlobalState, AnyAction>) {
    const state = {
      serverUrl,
      store: reduxStore,
      authToken: null
    }

    const network = Network.create(fetchGraphQL(state))
    const relayStore = new RelayModernStore(new RecordSource(), {
      resolverContext: {
        store: reduxStore,
        serverUrl
      }
    })
    super({
      store: relayStore,
      network,
      relayFieldLogger
    })
    this.state = state
    // bind it here to avoid this == undefined errors
    this.login = login(state)
  }
}

export type GetEnvironment = (connectionCount: number) => Atmosphere

/**
 * Hands out one Relay environment per Parabol connection, so a user who reconnects starts with an
 * empty store instead of the queries that failed while they were disconnected.
 */
export function createEnvironment(
  serverUrl: string,
  reduxStore: Store<GlobalState, AnyAction>
): GetEnvironment {
  let environmentConnectionCount = 0
  let environment = new Atmosphere(serverUrl, reduxStore)
  return (connectionCount) => {
    if (connectionCount !== environmentConnectionCount) {
      environmentConnectionCount = connectionCount
      environment = new Atmosphere(serverUrl, reduxStore)
    }
    return environment
  }
}
