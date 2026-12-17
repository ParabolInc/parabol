import linkTeamMutation from 'parabol-client/__generated__/useLinkTeamMutation.graphql'
import type {RequestParameters, Variables} from 'relay-runtime'

type PluginGraphQLRequest = {
  path: string
  headers: Record<string, string>
  body: {docId: string | null | undefined; query?: string | null; variables: Variables}
}

const getPluginGraphQLRequest = (
  params: RequestParameters,
  variables: Variables,
  isOAuth: boolean,
  authToken: string | null
): PluginGraphQLRequest => {
  if (!isOAuth) {
    return {
      path: '/graphql',
      headers: {'x-application-authorization': authToken ? `Bearer ${authToken}` : ''},
      body: {docId: params.id, query: params.text, variables}
    }
  }
  if (params.id && params.id === linkTeamMutation.params.id) {
    const {webhookToken: _webhookToken, ...linkVariables} = variables
    return {
      path: `/link-channel/${encodeURIComponent(variables.channelId)}`,
      headers: {},
      body: {docId: params.id, variables: linkVariables}
    }
  }
  return {
    path: '/graphql',
    headers: {},
    body: {docId: params.id, query: params.text, variables}
  }
}

export default getPluginGraphQLRequest
