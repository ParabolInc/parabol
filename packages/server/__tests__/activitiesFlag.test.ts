import {sendIntranet, sendPublic, signUp} from './common'

const applyActivitiesFlag = (orgIds: string[]) =>
  sendIntranet({
    query: `
      mutation ApplyActivitiesFlag($orgIds: [ID!]) {
        applyFeatureFlag(flagName: "Activities", subjects: {orgIds: $orgIds}) {
          organizations {
            id
          }
        }
      }
    `,
    variables: {orgIds}
  })

const getActivitiesFlags = (cookie: string) =>
  sendPublic({
    query: `
      query ActivitiesFlag {
        viewer {
          organizations {
            hasActivities: featureFlag(featureName: "Activities")
          }
        }
      }
    `,
    cookie
  })

test('an organization granted Activities has it, and other organizations do not', async () => {
  const flagged = await signUp()
  const unflagged = await signUp()

  const res = await applyActivitiesFlag([flagged.orgId])

  expect(res).toEqual({data: {applyFeatureFlag: {organizations: [{id: flagged.orgId}]}}})
  expect(await getActivitiesFlags(flagged.cookie)).toEqual({
    data: {viewer: {organizations: [{hasActivities: true}]}}
  })
  expect(await getActivitiesFlags(unflagged.cookie)).toEqual({
    data: {viewer: {organizations: [{hasActivities: false}]}}
  })
})
