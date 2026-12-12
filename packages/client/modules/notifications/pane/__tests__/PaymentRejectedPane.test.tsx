import '../../../../tiptap/extensions/__tests__/installHappyDom'
import renderNotificationPaneAnswered from './renderNotificationPaneAnswered'
import setUpPaneInRouter from './setUpPaneInRouter'

const mockCardEditor = {failure: null as Error | null}
const mockReportClientError = jest.fn()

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
jest.mock('../../../userDashboard/components/OrgBilling/OrgBillingCreditCardInfo', () => ({
  __esModule: true,
  default: ({organizationRef}: {organizationRef: unknown}) => {
    if (mockCardEditor.failure) throw mockCardEditor.failure
    const {creditCard} = jest
      .requireActual('react-relay')
      .useFragment(
        jest.requireActual(
          '../../../../__generated__/OrgBillingCreditCardInfo_organization.graphql'
        ).default,
        organizationRef
      )
    return jest
      .requireActual('react')
      .createElement(
        'div',
        null,
        `${creditCard.brand} ${creditCard.last4} expires ${creditCard.expiry}`
      )
  }
}))
jest.mock('../../../../utils/reportClientError', () => ({
  ...jest.requireActual('../../../../utils/reportClientError'),
  __esModule: true,
  default: (...args: unknown[]) => mockReportClientError(...args)
}))

const frozenNow = new Date('2026-12-11T12:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

let consoleError: jest.SpyInstance

beforeEach(() => {
  mockCardEditor.failure = null
  mockReportClientError.mockClear()
  consoleError = jest.spyOn(console, 'error')
})

afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled()
  consoleError.mockRestore()
})

const visaOnTeamPlan = {
  id: 'org1',
  isBillingLeader: true,
  billingTier: 'team',
  creditCard: {brand: 'Visa', expiry: '12/27', last4: '0042'}
}

const makeResponse = (viewerOrganizationUser: object | null) => ({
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
        organization: {id: 'org1', name: 'Acme', viewerOrganizationUser}
      }
    }
  }
})

const memberOf = (organization: object) => ({id: 'org1::user1', organization})

const expectPaymentHeaderAndLink = () => {
  expect(container.querySelector('h2')!.textContent).toBe(
    'Your Visa card ending in 0042 was rejected'
  )
  expect(container.querySelector('h2 + p')!.textContent).toBe('Acme · 2 hours ago')
  const updatePaymentLink = container.querySelector('a')!
  expect(updatePaymentLink.textContent).toBe('Update payment method')
  expect(updatePaymentLink.getAttribute('href')).toBe('/me/organizations/org1')
  expect(updatePaymentLink.parentElement!.children).toHaveLength(1)
  return updatePaymentLink
}

test('the card on file comes with the notification in one request', async () => {
  const sentVariables = await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse(memberOf(visaOnTeamPlan))
  )
  expect(sentVariables).toEqual([{notificationId: 'notification1'}])
  const updatePaymentLink = expectPaymentHeaderAndLink()
  const cardOnFile = updatePaymentLink.parentElement!.nextElementSibling!
  expect(cardOnFile.textContent).toBe('Visa 0042 expires 12/27')
  expect(cardOnFile.nextElementSibling).toBeNull()
  expect(container.textContent).not.toMatch(/Message Parabol|What happens next|Card on file/i)
})

test('someone no longer in the org sees the notification and no card', async () => {
  const sentVariables = await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse(null)
  )
  expect(sentVariables).toEqual([{notificationId: 'notification1'}])
  const updatePaymentLink = expectPaymentHeaderAndLink()
  expect(updatePaymentLink.parentElement!.nextElementSibling).toBeNull()
})

test('a card editor that fails to render leaves the header and the link', async () => {
  const failure = new Error('Failed to fetch dynamically imported module')
  mockCardEditor.failure = failure
  consoleError.mockImplementation(() => {})
  await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse(memberOf(visaOnTeamPlan))
  )
  const updatePaymentLink = expectPaymentHeaderAndLink()
  expect(updatePaymentLink.parentElement!.nextElementSibling).toBeNull()
  expect(mockReportClientError).toHaveBeenCalledWith(failure, expect.anything())
  expect(consoleError).toHaveBeenCalled()
  for (const [, loggedError] of consoleError.mock.calls) expect(loggedError).toBe(failure)
  consoleError.mockClear()
})
