import getKysely from '../postgres/getKysely'
import {sendIntranet, signUp} from './common'

afterAll(async () => {
  await getKysely().destroy()
})

const START_TRIAL = `
  mutation StartTrial($orgId: ID!) {
    startTrial(orgId: $orgId) {
      organization {
        id
      }
    }
  }
`

test('starting a trial still unlocks an organization the old teams limit locked', async () => {
  const owner = await signUp()
  const pg = getKysely()
  await pg
    .updateTable('Organization')
    .set({
      lockedAt: new Date('2024-02-01T00:00:00.000Z'),
      scheduledLockAt: new Date('2024-02-01T00:00:00.000Z'),
      tierLimitExceededAt: new Date('2024-01-01T00:00:00.000Z')
    })
    .where('id', '=', owner.orgId)
    .execute()

  const startTrialResult = await sendIntranet({
    query: START_TRIAL,
    variables: {orgId: owner.orgId}
  })

  const unlockedOrganization = await pg
    .selectFrom('Organization')
    .select(['lockedAt', 'scheduledLockAt', 'tierLimitExceededAt', 'trialStartDate'])
    .where('id', '=', owner.orgId)
    .executeTakeFirstOrThrow()
  expect(startTrialResult.errors).toBeUndefined()
  expect(unlockedOrganization).toMatchObject({
    lockedAt: null,
    scheduledLockAt: null,
    tierLimitExceededAt: null
  })
  expect(unlockedOrganization.trialStartDate).toBeInstanceOf(Date)
})
