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
    const flagged = await signUp()
    const unflagged = await signUp()

    const res = await applyFlag(flagName, [flagged.orgId])

    expect(res).toEqual({data: {applyFeatureFlag: {organizations: [{id: flagged.orgId}]}}})
    expect(await getFlags(flagName, flagged.cookie)).toEqual({
      data: {viewer: {organizations: [{hasFlag: true}]}}
    })
    expect(await getFlags(flagName, unflagged.cookie)).toEqual({
      data: {viewer: {organizations: [{hasFlag: false}]}}
    })
  }
)
