import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {CardOnFile_organization$key} from '../../../../__generated__/CardOnFile_organization.graphql'
import type {TierEnum} from '../../../../__generated__/OrganizationSubscription.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import CardOnFile from '../CardOnFile'

interface CardOrganization {
  isBillingLeader: boolean
  billingTier: TierEnum
  creditCard: {last4: string} | null
}

interface ViewerMembership {
  viewerOrganizationUser: {organization: CardOrganization} | null
}

let mockMembership: ViewerMembership
let mockCardOrganization: unknown

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: () => mockMembership
}))
jest.mock('../../../userDashboard/components/OrgBilling/OrgBillingCreditCardInfo', () => ({
  __esModule: true,
  default: ({organizationRef}: {organizationRef: unknown}) => {
    mockCardOrganization = organizationRef
    return jest.requireActual('react').createElement('div', null, 'Credit Card')
  }
}))

const teamOrganizationWithCard: CardOrganization = {
  isBillingLeader: true,
  billingTier: 'team',
  creditCard: {last4: '0042'}
}

const organizationRef = {} as CardOnFile_organization$key

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockCardOrganization = undefined
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderCardOnFile = async (organization: CardOrganization | null) => {
  mockMembership = {viewerOrganizationUser: organization && {organization}}
  await act(async () => root.render(<CardOnFile organization={organizationRef} />))
}

test('shows the card only where the viewer can update it', async () => {
  await renderCardOnFile(teamOrganizationWithCard)
  expect(container.textContent).toBe('Credit Card')
  expect(mockCardOrganization).toBe(teamOrganizationWithCard)
  await renderCardOnFile({...teamOrganizationWithCard, isBillingLeader: false})
  expect(container.innerHTML).toBe('')
  await renderCardOnFile({...teamOrganizationWithCard, billingTier: 'enterprise'})
  expect(container.innerHTML).toBe('')
})

test('loads nothing without a card on file', async () => {
  await renderCardOnFile({...teamOrganizationWithCard, creditCard: null})
  expect(container.innerHTML).toBe('')
  expect(mockCardOrganization).toBeUndefined()
})

test('draws nothing when the viewer is no longer on the organization', async () => {
  await renderCardOnFile(null)
  expect(container.innerHTML).toBe('')
})
