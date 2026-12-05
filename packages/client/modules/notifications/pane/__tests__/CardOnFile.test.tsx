import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PreloadedQuery} from 'react-relay'
import type {CardOnFileQuery} from '../../../../__generated__/CardOnFileQuery.graphql'
import type {TierEnum} from '../../../../__generated__/OrganizationSubscription.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import CardOnFile from '../CardOnFile'

interface CardOrganization {
  isBillingLeader: boolean
  billingTier: TierEnum
  creditCard: {last4: string} | null
}

let mockData: {viewer: {organization: CardOrganization | null}}
let mockCardOrganization: unknown

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  usePreloadedQuery: () => mockData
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

const queryRef = {} as PreloadedQuery<CardOnFileQuery>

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
  mockData = {viewer: {organization}}
  await act(async () => root.render(<CardOnFile queryRef={queryRef} />))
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

test('draws nothing when the viewer is not on the organization', async () => {
  await renderCardOnFile(null)
  expect(container.innerHTML).toBe('')
})
