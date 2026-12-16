import type {Environment} from 'relay-runtime'

const getConnectionNodeIds = (environment: Environment, connectionId: string) => {
  const source = environment.getStore().getSource()
  const edgeIds = (source.get(connectionId)?.edges as {__refs: string[]}).__refs
  return edgeIds.map((edgeId) => (source.get(edgeId)?.node as {__ref: string}).__ref)
}

export default getConnectionNodeIds
