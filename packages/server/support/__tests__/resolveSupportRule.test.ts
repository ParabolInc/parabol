import {and, or, rule} from 'graphql-shield'
import AuthToken from '../../database/types/AuthToken'
import type {ShieldRule} from '../../graphql/composeResolvers'
import type {SerializedResourceGrants} from '../../graphql/public/ResourceGrants'
import {hasUnrestrictedGrant} from '../../graphql/public/rules/hasUnrestrictedGrant'
import {resolveShieldRule} from './resolveSupportRule'

const passingRule = rule('passingRule', {cache: 'no_cache'})(() => true)
const failingRule = rule('failingRule', {cache: 'no_cache'})(() => false)
const throwingRule = rule('throwingRule', {cache: 'no_cache'})(() => {
  throw new Error('the rule threw')
})

const resolveComposedRule = (composedRule: ShieldRule) =>
  resolveShieldRule(composedRule, 'Mutation', 'addSupportMessage', {
    authToken: new AuthToken({sub: 'supportRuleViewer', tms: []})
  })

test('rules that pass resolve true through and() and or()', async () => {
  expect(await resolveComposedRule(and(passingRule, or(passingRule, passingRule)))).toBe(true)
})

test('a rule that throws rejects, as it does in the server, instead of answering false', async () => {
  await expect(
    resolveComposedRule(and(passingRule, or(throwingRule, failingRule)))
  ).rejects.toThrow('the rule threw')
})

const resolveGrantRule = (grants?: SerializedResourceGrants) =>
  resolveShieldRule(hasUnrestrictedGrant, 'Query', 'viewer', {
    authToken: new AuthToken({sub: 'supportRuleViewer', tms: []}),
    grants
  })

test('no grants, or grants that reach everything, pass hasUnrestrictedGrant', async () => {
  expect(await resolveGrantRule()).toBe(true)
  expect(
    await resolveGrantRule({grantedOrgIds: null, grantedTeamIds: null, grantedPageIds: null})
  ).toBe(true)
})

test('grants limited to a team fail hasUnrestrictedGrant', async () => {
  expect(
    await resolveGrantRule({
      grantedOrgIds: [],
      grantedTeamIds: ['grantedTeam'],
      grantedPageIds: null
    })
  ).toMatchObject({extensions: {code: 'FORBIDDEN'}})
})
