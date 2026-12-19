import AuthToken from '../../database/types/AuthToken'
import type {SerializedResourceGrants} from '../../graphql/public/ResourceGrants'
import {hasUnrestrictedGrant} from '../../graphql/public/rules/hasUnrestrictedGrant'
import {resolveShieldRule} from './resolveSupportRule'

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
