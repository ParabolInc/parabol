import linkTeamMutation from 'parabol-client/__generated__/useLinkTeamMutation.graphql'
import type {RequestParameters} from 'relay-runtime'
import getPluginGraphQLRequest from '../getPluginGraphQLRequest'

const linkParams = linkTeamMutation.params
const otherParams = {...linkParams, id: 'q_other', name: 'OtherQuery'} as RequestParameters
const linkVariables = {teamId: 'team1', channelId: 'channel/1', webhookToken: null}

test('shared secret mode sends every operation to /graphql with the token', () => {
  expect(getPluginGraphQLRequest(linkParams, linkVariables, false, 'token1')).toEqual({
    path: '/graphql',
    headers: {'x-application-authorization': 'Bearer token1'},
    body: {docId: linkParams.id, query: linkParams.text, variables: linkVariables}
  })
})

test('oauth mode sends linking a channel to /link-channel as a persisted operation', () => {
  const request = getPluginGraphQLRequest(linkParams, linkVariables, true, 'stale')
  expect(request).toEqual({
    path: '/link-channel/channel%2F1',
    headers: {},
    body: {docId: linkParams.id, variables: {teamId: 'team1', channelId: 'channel/1'}}
  })
  expect(JSON.parse(JSON.stringify(request.body))).not.toHaveProperty('query')
})

test('oauth mode sends other operations to /graphql without a token', () => {
  expect(getPluginGraphQLRequest(otherParams, {}, true, 'stale')).toEqual({
    path: '/graphql',
    headers: {},
    body: {docId: 'q_other', query: otherParams.text, variables: {}}
  })
})
