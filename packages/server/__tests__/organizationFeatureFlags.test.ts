import {sendIntranet, sendPublic, signUp} from './common'

const applyFlag = (flagName: string, orgIds: string[]) =>
  sendIntranet({
    query: `
      mutation ApplyFlag($flagName: String!, $orgIds: [ID!]) {
        applyFeatureFlag(flagName: $flagName, subjects: {orgIds: $orgIds}) {
          organizations {
            id
          }
        }
      }
    `,
    variables: {flagName, orgIds}
  })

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

test.each(['Activities', 'Notifications'])(
  'an organization granted %s has it, and other organizations do not',
  async (flagName) => {
    const flaggedAccount = await signUp()
    const unflaggedAccount = await signUp()

    const applyResponse = await applyFlag(flagName, [flaggedAccount.orgId])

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
