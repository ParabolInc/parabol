let mockCardModuleLoadCount = 0

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../userDashboard/components/OrgBilling/OrgBillingCreditCardInfo', () => {
  mockCardModuleLoadCount += 1
  return {__esModule: true, default: () => null}
})

beforeAll(() => {
  Object.assign(globalThis, {__APP_VERSION__: '0.0.0'})
})

test('loading the payment pane loads no card module, so Stripe stays out of every Notifications visit', async () => {
  await import('../PaymentRejectedPane')
  expect(mockCardModuleLoadCount).toBe(0)
})
