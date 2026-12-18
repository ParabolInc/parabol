import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {BillingLeaderOrganization_organization$key} from '../../../../__generated__/BillingLeaderOrganization_organization.graphql'
import type {TierEnum} from '../../../../__generated__/OrganizationSubscription.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import BillingLeaderOrganization from '../BillingLeaderOrganization'

interface PaneOrganization {
  name: string
  tier: TierEnum
  billingTier: TierEnum
  periodEnd: string | null
  isBillingLeader: boolean
}

interface ViewerMembership {
  viewerOrganizationUser: {organization: PaneOrganization} | null
}

let mockMembership: ViewerMembership

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockMembership
}))
jest.mock('../../../userDashboard/components/OrgBilling/OrgUsage', () => ({
  __esModule: true,
  default: () => jest.requireActual('react').createElement('div', null, 'Usage counts')
}))

const acmeOnTeam: PaneOrganization = {
  name: 'Acme',
  tier: 'team',
  billingTier: 'team',
  periodEnd: '2027-01-04T12:00:00',
  isBillingLeader: true
}

const organizationRef = {} as BillingLeaderOrganization_organization$key

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderOrganization = (organization: PaneOrganization | null) => {
  mockMembership = {viewerOrganizationUser: organization && {organization}}
  act(() => root.render(<BillingLeaderOrganization organization={organizationRef} />))
}

const organizationSection = () => container.querySelector('section')!
const planRow = () => organizationSection().querySelector('h3 + div')!
const billingNote = () => container.querySelector('section ~ p')

test('no cycle line without a period end', () => {
  renderOrganization({...acmeOnTeam, tier: 'team', billingTier: 'starter', periodEnd: null})
  expect(Array.from(planRow().children, ({textContent}) => textContent)).toEqual([
    'Acme is currently on a Free Trial for the Team Plan.'
  ])
  expect(container.textContent).not.toContain('Billing cycle ends')
})

test('the note only while the viewer is a billing leader', () => {
  renderOrganization(acmeOnTeam)
  expect(billingNote()!.textContent).toBe(
    'You can now change the plan and payment method, add and remove members, and get billing notices like this one.'
  )
  expect(billingNote()!.className).toContain('mt-6')
  expect(billingNote()!.querySelector("svg[aria-hidden='true']")).not.toBeNull()
  renderOrganization({...acmeOnTeam, isBillingLeader: false})
  expect(organizationSection()).not.toBeNull()
  expect(billingNote()).toBeNull()
})
