import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, useState} from 'react'
import type {PromptToJoinOrgPane_notification$key} from '../../../../__generated__/PromptToJoinOrgPane_notification.graphql'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import PromptToJoinOrgPane from '../PromptToJoinOrgPane'
import setUpPaneInRouter from './setUpPaneInRouter'

const mockRequestToJoinDomain = jest.fn()
const mockSetNotificationStatus = jest.fn()
const mockEmit = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () =>
  jest
    .requireActual('./setUpPaneInRouter')
    .contentPickerRendering('../../content/PromptToJoinOrgContent')
)
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('../../../../mutations/useRequestToJoinDomainMutation', () => ({
  __esModule: true,
  default: () => [mockRequestToJoinDomain, false]
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))
jest.mock('../NotificationNotNowButton', () => ({
  __esModule: true,
  default: ({notificationId}: {notificationId: string}) =>
    jest
      .requireActual('react')
      .createElement('button', {type: 'button', 'data-not-now': notificationId}, 'Not now')
}))

const frozenNow = new Date('2026-12-05T10:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

beforeEach(() => {
  mockRequestToJoinDomain.mockReset()
  mockSetNotificationStatus.mockReset()
  mockEmit.mockReset()
})

interface PromptFacts {
  activeDomain: string
  domainJoinRequest: {id: string} | null
}

const acmePrompt: PromptFacts = {activeDomain: 'acme.co', domainJoinRequest: null}
const sentAcmePrompt: PromptFacts = {...acmePrompt, domainJoinRequest: {id: 'request1'}}

const makeNotification = ({activeDomain, domainJoinRequest}: PromptFacts) =>
  ({
    id: 'notification1',
    createdAt: '2026-11-28T10:00:00',
    activeDomain,
    domainJoinRequest
  }) as unknown as PromptToJoinOrgPane_notification$key

let showPrompt: (prompt: PromptFacts) => void = () => {}

const PromptPaneLive = ({initial}: {initial: PromptFacts}) => {
  const [prompt, setPrompt] = useState<PromptFacts>(initial)
  showPrompt = setPrompt
  return <PromptToJoinOrgPane notification={makeNotification(prompt)} />
}

const renderPane = (initial: PromptFacts) =>
  renderPaneInRouter(<PromptPaneLive initial={initial} />)

const headerMeta = () => container.querySelector('h2 + p')!.textContent
const sectionLabels = () =>
  Array.from(container.querySelectorAll('section h3'), (h3) => h3.textContent)
const companyCardText = () =>
  container.querySelector('section [aria-hidden="true"]')!.nextElementSibling!
const companyCardTitle = () => companyCardText().firstElementChild!.textContent
const companyCardLine = () => companyCardText().lastElementChild!.textContent
const paneNote = () => container.querySelector('section ~ p')!
const resolvedLine = () => container.querySelector('[role="status"]')
const buttonLabels = () =>
  Array.from(container.querySelectorAll('button'), ({textContent}) => textContent)
const requestToJoinButton = () =>
  Array.from(container.querySelectorAll('button')).find(
    ({textContent}) => textContent === 'Request to join'
  )!

const joinNote = 'If they accept, they choose which of their teams you join.'

test('offers Request to join and Not now, and names the domain only', async () => {
  await renderPane(acmePrompt)
  expect(container.querySelector('h2')!.textContent).toBe('Your teammates at acme.co use Parabol')
  expect(headerMeta()).toBe('Because you signed up with an acme.co address · 7 days ago')
  expect(buttonLabels()).toEqual(['Request to join', 'Not now'])
  expect(container.querySelector('[data-not-now]')!.getAttribute('data-not-now')).toBe(
    'notification1'
  )
  expect(container.querySelectorAll('a')).toHaveLength(0)
  expect(resolvedLine()).toBeNull()
  expect(sectionLabels()).toEqual(['Your company'])
  expect(companyCardTitle()).toBe('acme.co')
  expect(companyCardLine()).toBe('Team leads there review join requests')
  expect(paneNote().textContent).toBe(joinNote)
  expect(container.textContent).toBe(
    [
      'Your teammates at acme.co use Parabol',
      'Because you signed up with an acme.co address · 7 days ago',
      'Request to join',
      'Not now',
      'Your company',
      'acme.co',
      'Team leads there review join requests',
      joinNote
    ].join('')
  )
})

test('says a before a consonant', async () => {
  await renderPane({...acmePrompt, activeDomain: 'parabol.co'})
  expect(headerMeta()).toBe('Because you signed up with a parabol.co address · 7 days ago')
})

test('resolves once the request exists', async () => {
  await renderPane(acmePrompt)
  await act(async () => showPrompt(sentAcmePrompt))
  expect(resolvedLine()!.textContent).toBe('Request sent. A team lead at acme.co will review it.')
  expect(container.querySelectorAll('button')).toHaveLength(0)
  expect(companyCardTitle()).toBe('acme.co')
  expect(paneNote().textContent).toBe(joinNote)
})

test('moves focus to the resolved line after Request to join', async () => {
  await renderPane(acmePrompt)
  const requestButton = requestToJoinButton()
  act(() => requestButton.focus())
  await act(async () => requestButton.click())
  expect(mockRequestToJoinDomain).toHaveBeenCalledTimes(1)
  await act(async () =>
    showPrompt({...acmePrompt, domainJoinRequest: {id: 'client:notification1:sentJoinRequest'}})
  )
  expect(requestButton.isConnected).toBe(false)
  expect(document.activeElement?.getAttribute('role')).toBe('status')
  expect(document.activeElement).toBe(resolvedLine())
})

test('keeps focus on Request to join when the server refuses', async () => {
  await renderPane(acmePrompt)
  const requestButton = requestToJoinButton()
  act(() => requestButton.focus())
  await act(async () => requestButton.click())
  expect(requestButton.getAttribute('aria-disabled')).toBe('true')
  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus).toHaveBeenCalledWith({
    variables: {notificationId: 'notification1', status: 'CLICKED'}
  })
  expect(mockRequestToJoinDomain).toHaveBeenCalledTimes(1)
  const [[{variables, onError}]] = mockRequestToJoinDomain.mock.calls
  expect(variables).toEqual({})
  await act(async () =>
    onError(
      new GraphQLServerError([
        {
          name: 'GraphQLError',
          message: 'No relevant organizations in the domain were found',
          extensions: {code: 'NOT_FOUND'}
        }
      ])
    )
  )
  expect(requestButton.getAttribute('aria-disabled')).toBe('false')
  expect(document.activeElement).toBe(requestButton)
  expect(resolvedLine()).toBeNull()
  expect(buttonLabels()).toEqual(['Request to join', 'Not now'])
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({
      key: 'requestToJoinDomainError',
      message: 'No relevant organizations in the domain were found'
    })
  )
})
