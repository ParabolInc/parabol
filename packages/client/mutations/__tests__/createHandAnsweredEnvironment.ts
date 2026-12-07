import {
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import type {Sink} from 'relay-runtime/network/RelayObservable'
import type {RecordMap} from 'relay-runtime/store/RelayStoreTypes'

const createHandAnsweredEnvironment = (seedRecords: RecordMap) => {
  const sentVariables: Variables[] = []
  let latestSink: Sink<GraphQLResponse> | undefined
  const environment = new Environment({
    network: Network.create((_request, variables) =>
      Observable.create<GraphQLResponse>((sink) => {
        sentVariables.push(variables)
        latestSink = sink
      })
    ),
    store: new Store(new RecordSource(seedRecords))
  })
  const answer = (response: GraphQLResponse) => {
    latestSink!.next(response)
    latestSink!.complete()
  }
  const refuse = (error: Error) => latestSink!.error(error)
  return {environment, sentVariables, answer, refuse}
}

export default createHandAnsweredEnvironment
