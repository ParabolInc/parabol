import '../../../../tiptap/extensions/__tests__/installHappyDom'
import renderNotificationPaneAnswered from './renderNotificationPaneAnswered'
import setUpPaneInRouter from './setUpPaneInRouter'

let mockCardModuleLoadCount = 0

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (template: TemplateStringsArray) => {
    const [, artifactName] =
      template.join('').match(/(?:query|fragment|mutation|subscription)\s+(\w+)/) ?? []
    return jest.requireActual(`../../../../__generated__/${artifactName}.graphql`).default
  }
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [jest.fn(), false]
}))
jest.mock('../../../userDashboard/components/OrgBilling/OrgBillingCreditCardInfo', () => {
  mockCardModuleLoadCount += 1
  return {
    __esModule: true,
    default: () => jest.requireActual('react').createElement('div', null, 'Credit Card')
  }
})

const {container, renderPaneInRouter} = setUpPaneInRouter(new Date('2026-12-11T12:00:00').getTime())

beforeAll(() => {
  Object.assign(globalThis, {__APP_VERSION__: '0.0.0'})
})

const makeResponse = (organization: object) => ({
  data: {
    viewer: {
      id: 'user1',
      picture: null,
      preferredName: 'Jordan',
      organizations: [],
      notification: {
        __typename: 'NotifyPaymentRejected',
        id: 'notification1',
        status: 'UNREAD',
        type: 'PAYMENT_REJECTED',
        createdAt: '2026-12-11T10:00:00',
        brand: 'Visa',
        last4: '0042',
        organization: {
          id: 'org1',
          name: 'Acme',
          viewerOrganizationUser: {id: 'org1::user1', organization: {id: 'org1', ...organization}}
        }
      }
    }
  }
})

const visaCard = {brand: 'Visa', expiry: '12/27', last4: '0042'}

test('loading the payment pane loads no card module, so Stripe stays out of every Notifications visit', async () => {
  await import('../PaymentRejectedPane')
  expect(mockCardModuleLoadCount).toBe(0)
})

test('a notification with no card on file shows the header and loads no card module', async () => {
  await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse({isBillingLeader: true, billingTier: 'team', creditCard: null})
  )
  expect(container.querySelector('h2')!.textContent).toBe(
    'Your Visa card ending in 0042 was rejected'
  )
  expect(mockCardModuleLoadCount).toBe(0)
})

test('a card the viewer cannot update loads no card module', async () => {
  await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse({isBillingLeader: false, billingTier: 'team', creditCard: visaCard})
  )
  expect(container.querySelector('h2')).not.toBeNull()
  expect(container.textContent).not.toContain('Credit Card')
  expect(mockCardModuleLoadCount).toBe(0)
})

test('the card section still loads its editor code only when a card shows', async () => {
  await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse({isBillingLeader: true, billingTier: 'team', creditCard: visaCard})
  )
  expect(container.textContent).toContain('Credit Card')
  expect(mockCardModuleLoadCount).toBe(1)
})
