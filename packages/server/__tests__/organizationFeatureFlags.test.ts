import {applyOrganizationFeatureFlag, sendPublic, signUp} from './common'

const getFlags = (featureName: string, cookie: string) =>
  sendPublic({
    query: `
      query OrganizationFlag($featureName: String!) {
        viewer {
          organizations {
            hasFlag: featureFlag(featureName: $featureName)
          }
        }
      }
    `,
    variables: {featureName},
    cookie
  })

test.each(['Activities', 'Notifications', 'SupportRollout', 'newActivity'])(
  'an organization granted %s has it, and other organizations do not',
  async (flagName) => {
    const flaggedAccount = await signUp()
    const unflaggedAccount = await signUp()

    const applyResponse = await applyOrganizationFeatureFlag(flagName, [flaggedAccount.orgId])

    expect(applyResponse).toEqual({
      data: {applyFeatureFlag: {organizations: [{id: flaggedAccount.orgId}]}}
    })
    expect(await getFlags(flagName, flaggedAccount.cookie)).toEqual({
      data: {viewer: {organizations: [{hasFlag: true}]}}
    })
    expect(await getFlags(flagName, unflaggedAccount.cookie)).toEqual({
      data: {viewer: {organizations: [{hasFlag: false}]}}
    })
  }
)
