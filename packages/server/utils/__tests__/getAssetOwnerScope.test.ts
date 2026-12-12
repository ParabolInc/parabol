import getAssetOwnerScope, {canScopesReadAsset} from '../getAssetOwnerScope'

test.each(['Support', 'SupportNote'] as const)('no token scope can read or write %s', (scope) => {
  expect(getAssetOwnerScope(scope, 'read')).toBeNull()
  expect(getAssetOwnerScope(scope, 'write')).toBeNull()
  expect(
    canScopesReadAsset(
      ['pages:read', 'users:read', 'teams:read', 'orgs:read'],
      scope,
      '123',
      'picture'
    )
  ).toBe(false)
  expect(canScopesReadAsset(['pages:read'], scope, '123', 'assets')).toBe(false)
})

test('an owner scope maps to the matching token scope', () => {
  expect(getAssetOwnerScope('Page', 'write')).toBe('pages:write')
  expect(getAssetOwnerScope('Team', 'read')).toBe('teams:read')
  expect(getAssetOwnerScope('Organization', 'read')).toBe('orgs:read')
  expect(getAssetOwnerScope('User', 'write')).toBe('users:write')
})
