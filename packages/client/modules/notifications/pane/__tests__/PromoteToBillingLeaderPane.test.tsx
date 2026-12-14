import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {createElement} from 'react'
import renderNotificationPaneAnswered from './renderNotificationPaneAnswered'
import setUpPaneInRouter from './setUpPaneInRouter'

const mockUsage = {failure: null as Error | null}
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
jest.mock('../../../../ui/Avatar/AvatarImage', () => ({
  AvatarImage: ({src, alt}: {src?: string; alt?: string}) =>
    jest.requireActual('react').createElement('img', {src, alt})
}))
jest.mock('../../../userDashboard/components/OrgBilling/OrgUsage', () => ({
  __esModule: true,
  default: (props: object) => {
    if (mockUsage.failure) throw mockUsage.failure
    return createElement(
      jest.requireActual('../../../userDashboard/components/OrgBilling/OrgUsage').default,
      props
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
  mockUsage.failure = null
  mockReportClientError.mockClear()
  consoleError = jest.spyOn(console, 'error')
})

afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled()
  consoleError.mockRestore()
})

const acmeOnTeamPlan = {
  id: 'org1',
  name: 'Acme',
  tier: 'team',
  billingTier: 'team',
  periodEnd: '2027-01-04T12:00:00',
  isBillingLeader: true,
  allTeamsCount: 3,
  orgUserCount: {activeUserCount: 4, inactiveUserCount: 1}
}

const makeResponse = (viewerOrganizationUser: object | null) => ({
  data: {
    viewer: {
      id: 'user1',
      picture: null,
      preferredName: 'Jordan',
      organizations: [],
      notification: {
        __typename: 'NotifyPromoteToOrgLeader',
        id: 'notification1',
        status: 'UNREAD',
        type: 'PROMOTE_TO_BILLING_LEADER',
        createdAt: '2026-12-11T10:00:00',
        organization: {id: 'org1', name: 'Acme', picture: null, viewerOrganizationUser}
      }
    }
  }
})

const memberOf = (organization: object) => ({id: 'org1::user1', organization})

const organizationSection = () => container.querySelector('section')
const billingNote = () => container.querySelector('section ~ p')

test("the organization's details come with the notification in one request", async () => {
  const sentVariables = await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse(memberOf(acmeOnTeamPlan))
  )
  expect(sentVariables).toEqual([{notificationId: 'notification1'}])
  expect(container.querySelector('h2')!.textContent).toBe(
    'You’ve been promoted to billing leader for Acme'
  )
  expect(container.querySelector('h2 + p')!.textContent).toBe('2 hours ago')
  const seeOrganizationLink = container.querySelector('a')!
  expect(seeOrganizationLink.textContent).toBe('See organization')
  expect(seeOrganizationLink.getAttribute('href')).toBe('/me/organizations/org1')
  expect(organizationSection()!.previousElementSibling).toBe(seeOrganizationLink.parentElement)
  expect(organizationSection()!.querySelector('h3')!.textContent).toBe('Organization')
  expect(organizationSection()!.textContent).toContain('Acme is currently on the Team Plan.')
  expect(organizationSection()!.textContent).toContain('Billing cycle ends January 4, 2027')
  expect(organizationSection()!.textContent).toContain('3Total teams')
  expect(organizationSection()!.textContent).toContain('5Total members')
  expect(billingNote()!.textContent).toContain('You can now change the plan and payment method')
})

test('someone no longer in the org sees the notification and no organization section', async () => {
  const sentVariables = await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse(null)
  )
  expect(sentVariables).toEqual([{notificationId: 'notification1'}])
  expect(container.querySelector('h2')!.textContent).toBe(
    'You’ve been promoted to billing leader for Acme'
  )
  expect(container.querySelector('h2 + p')!.textContent).toBe('2 hours ago')
  expect(container.querySelector('a')!.getAttribute('href')).toBe('/me/organizations/org1')
  expect(organizationSection()).toBeNull()
  expect(billingNote()).toBeNull()
})

test('an organization section that fails to render leaves the header and the link', async () => {
  const failure = new Error('Organization section failed')
  mockUsage.failure = failure
  consoleError.mockImplementation(() => {})
  await renderNotificationPaneAnswered(
    renderPaneInRouter,
    container,
    makeResponse(memberOf(acmeOnTeamPlan))
  )
  expect(container.querySelector('h2')!.textContent).toBe(
    'You’ve been promoted to billing leader for Acme'
  )
  expect(container.querySelector('a')!.textContent).toBe('See organization')
  expect(organizationSection()).toBeNull()
  expect(billingNote()).toBeNull()
  expect(mockReportClientError).toHaveBeenCalledWith(failure, expect.anything())
  expect(consoleError).toHaveBeenCalled()
  for (const [, loggedError] of consoleError.mock.calls) expect(loggedError).toBe(failure)
  consoleError.mockClear()
})
