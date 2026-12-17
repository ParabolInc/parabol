export interface FeatureFlag {
  featureName: string
  scope: 'Organization' | 'Team' | 'User'
  description: string
  expiresAt: Date
  createdAt: Date
  updatedAt: Date
  isPublic: boolean
}

export const FEATURE_FLAGS = {
  SCIM: {
    featureName: 'SCIM',
    scope: 'Organization',
    description: 'Provision organization users via SCIM',
    expiresAt: new Date('2026-11-30T23:59:59.999+00:00'),
    createdAt: new Date('2026-02-04T21:22:20.661405+00:00'),
    updatedAt: new Date('2026-02-04T21:22:20.661405+00:00'),
    isPublic: false
  },
  Databases: {
    featureName: 'Databases',
    scope: 'Organization',
    description: 'Experimental databases in pages',
    expiresAt: new Date('2027-03-01T00:00:00+00:00'),
    createdAt: new Date('2025-11-20T12:18:02.763416+00:00'),
    updatedAt: new Date('2025-11-20T12:18:02.763416+00:00'),
    isPublic: true
  },
  ConfluenceExport: {
    featureName: 'ConfluenceExport',
    scope: 'Organization',
    description: 'Export Pages to Confluence Cloud',
    expiresAt: new Date('2027-08-01T00:00:00+00:00'),
    createdAt: new Date('2026-07-27T00:00:00+00:00'),
    updatedAt: new Date('2026-07-27T00:00:00+00:00'),
    isPublic: false
  },
  Activities: {
    featureName: 'Activities',
    scope: 'Organization',
    description: 'The Activities page, which replaces Meetings',
    expiresAt: new Date('2027-06-30T00:00:00+00:00'),
    createdAt: new Date('2026-11-28T00:00:00+00:00'),
    updatedAt: new Date('2026-11-28T00:00:00+00:00'),
    isPublic: false
  },
  Notifications: {
    featureName: 'Notifications',
    scope: 'Organization',
    description: 'The Notifications page, which replaces the bell and History',
    expiresAt: new Date('2027-06-30T00:00:00+00:00'),
    createdAt: new Date('2026-12-03T00:00:00+00:00'),
    updatedAt: new Date('2026-12-03T00:00:00+00:00'),
    isPublic: false
  },
  SupportRollout: {
    featureName: 'SupportRollout',
    scope: 'Organization',
    description: 'People can start a support conversation from the app',
    expiresAt: new Date('2027-06-30T00:00:00+00:00'),
    createdAt: new Date('2026-12-09T00:00:00+00:00'),
    updatedAt: new Date('2026-12-09T00:00:00+00:00'),
    isPublic: false
  },
  newActivity: {
    featureName: 'newActivity',
    scope: 'Organization',
    description: 'Add Meeting opens the new Start a meeting page instead of the activity library',
    expiresAt: new Date('2027-06-30T00:00:00+00:00'),
    createdAt: new Date('2026-12-14T00:00:00+00:00'),
    updatedAt: new Date('2026-12-14T00:00:00+00:00'),
    isPublic: false
  }
} as const satisfies Record<string, FeatureFlag>

export type FeatureFlagName = keyof typeof FEATURE_FLAGS

export type FeatureFlagRecord = FeatureFlag & {featureName: FeatureFlagName}

export function getFeatureFlag(featureName: FeatureFlagName): FeatureFlagRecord
export function getFeatureFlag(featureName: string): FeatureFlagRecord | undefined
export function getFeatureFlag(featureName: string) {
  return (FEATURE_FLAGS as Record<string, FeatureFlagRecord>)[featureName]
}

export const getFeatureFlagsByScope = (
  scope: FeatureFlag['scope'] | 'all'
): FeatureFlagRecord[] => {
  const now = new Date()
  return Object.values(FEATURE_FLAGS)
    .filter((flag) => flag.expiresAt > now)
    .filter((flag) => scope === 'all' || flag.scope === scope)
    .sort((a, b) => a.featureName.localeCompare(b.featureName))
}
