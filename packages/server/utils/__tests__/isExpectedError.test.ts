import {GraphQLError} from 'graphql'
import isExpectedError from '../isExpectedError'
import {ThirdPartyResponseError} from '../ThirdPartyResponseError'

const answer = (status: number) =>
  new ThirdPartyResponseError('Received non-JSON Atlassian Response', {
    integration: 'jira',
    method: 'GET',
    endpoint: 'api.atlassian.com/ex/jira/:id/rest/api/3/issue/:id',
    path: '/ex/jira/made-up-cloud-id/rest/api/3/issue/OG-1',
    status,
    contentType: 'text/html;charset=utf-8',
    body: '<title>Oops - an error has occurred</title>'
  })

test.each([500, 503, 504])('a provider answering %i is expected', (status) => {
  expect(isExpectedError(answer(status))).toBe(true)
})

test('a provider answering 4xx without JSON is still unexpected', () => {
  expect(isExpectedError(answer(400))).toBe(false)
})

test('a resolver error wrapping a provider outage is expected', () => {
  const wrapped = new GraphQLError('Received non-JSON Atlassian Response', {
    originalError: answer(503)
  })
  expect(isExpectedError(wrapped)).toBe(true)
})
