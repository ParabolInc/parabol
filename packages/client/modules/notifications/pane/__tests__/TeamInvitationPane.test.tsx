import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, useState} from 'react'
import type {TeamInvitationPane_notification$key} from '../../../../__generated__/TeamInvitationPane_notification.graphql'
import type {TeamInvitationPane_viewer$key} from '../../../../__generated__/TeamInvitationPane_viewer.graphql'
import {MIN} from '../../../../utils/date/relativeDate'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import TeamInvitationPane from '../TeamInvitationPane'
import {setUpPaneInRouter} from './renderPaneInRouter'

const mockAcceptTeamInvitation = jest.fn()
const mockSetNotificationStatus = jest.fn()
const mockEmit = jest.fn()
const mockUseIsActivitiesEnabled = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../content/NotificationContentPicker', () =>
  jest
    .requireActual('./renderPaneInRouter')
    .contentPickerRendering('../../content/TeamInvitationContent')
)
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('../../../../mutations/useAcceptTeamInvitationMutation', () => ({
  __esModule: true,
  default: () => [mockAcceptTeamInvitation, false]
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))
jest.mock('../../../../hooks/useIsActivitiesEnabled', () => ({
  __esModule: true,
  default: (viewerRef: unknown) => mockUseIsActivitiesEnabled(viewerRef)
}))

const frozenNow = new Date('2026-12-05T10:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

beforeEach(() => {
  mockAcceptTeamInvitation.mockReset()
  mockSetNotificationStatus.mockReset()
  mockEmit.mockReset()
  mockUseIsActivitiesEnabled.mockReset().mockReturnValue(true)
})

const viewerOnAcme = {organizations: [{id: 'org1', name: 'Acme'}]}
const viewerOutsideAcme = {organizations: []}
const openInvitation = {
  isViewerOnTeam: false,
  acceptedAt: null,
  expiresAt: '2026-12-21T09:00:00'
}
const joinedInvitation = {
  ...openInvitation,
  isViewerOnTeam: true,
  acceptedAt: '2026-12-05T10:00:00'
}
const expiredInvitation = {...openInvitation, expiresAt: '2026-12-01T09:00:00'}
const usedInvitation = {...openInvitation, acceptedAt: '2026-11-20T09:00:00'}
type InvitationFacts = typeof openInvitation | typeof joinedInvitation

const openNote =
  'Once you join, Platform’s activities show up in Activities, and you can see its tasks and the Pages shared with it.'
const joinedNote =
  'Platform’s activities now show up in Activities, and you can see its tasks and the Pages shared with it.'

const makeNotification = ({isViewerOnTeam, acceptedAt, expiresAt}: InvitationFacts) =>
  ({
    id: 'notification1',
    createdAt: '2026-12-03T10:00:00',
    invitation: {
      id: 'invitation1',
      token: 'token1',
      expiresAt,
      acceptedAt,
      inviter: {preferredName: 'Ana Lopez', picture: null, email: 'ana@acme.co'}
    },
    team: {id: 'team1', name: 'Platform', orgId: 'org1', isViewerOnTeam}
  }) as unknown as TeamInvitationPane_notification$key

let showInvitation: (invitation: InvitationFacts) => void = () => {}

const InvitationPaneLive = ({initial, viewer}: {initial: InvitationFacts; viewer: object}) => {
  const [invitation, setInvitation] = useState<InvitationFacts>(initial)
  showInvitation = setInvitation
  return (
    <TeamInvitationPane
      notification={makeNotification(invitation)}
      viewer={viewer as unknown as TeamInvitationPane_viewer$key}
    />
  )
}

const renderPane = (initial: InvitationFacts, viewer: object = viewerOnAcme) =>
  renderPaneInRouter(<InvitationPaneLive initial={initial} viewer={viewer} />)

const sectionLabels = () =>
  Array.from(container.querySelectorAll('section h3'), (h3) => h3.textContent)
const teamCardText = () =>
  container.querySelector('section [aria-hidden="true"]')!.nextElementSibling!
const teamCardTitle = () => teamCardText().firstElementChild!.textContent
const teamCardLine = () => teamCardText().lastElementChild!.textContent
const headerMeta = () => container.querySelector('h2 + p')!.textContent
const paneNote = () => container.querySelector('section ~ p')!
const resolvedLine = () => container.querySelector('[role="status"]')
const acceptButtons = () =>
  Array.from(container.querySelectorAll('button')).filter(
    ({textContent}) => textContent === 'Accept invitation'
  )
const links = () => Array.from(container.querySelectorAll('a'))

test('shows the team, who invited you and when the invitation expires', async () => {
  await renderPane(openInvitation)
  expect(container.querySelector('h2')!.textContent).toBe(
    'Ana Lopez invited you to the Platform team'
  )
  expect(headerMeta()).toBe('Acme · 2 days ago')
  expect(sectionLabels()).toEqual(['Team'])
  expect(teamCardTitle()).toBe('Platform')
  expect(teamCardLine()).toBe('Invited by Ana Lopez · the invitation expires Dec 21')
  expect(acceptButtons()).toHaveLength(1)
  expect(container.querySelectorAll('button')).toHaveLength(1)
  expect(links()).toHaveLength(0)
  expect(resolvedLine()).toBeNull()
  expect(paneNote().textContent).toBe(openNote)
})

test('leaves the organization out for an invitee outside it', async () => {
  await renderPane(openInvitation, viewerOutsideAcme)
  expect(headerMeta()).toBe('2 days ago')
})

test('names the nav item the viewer has in the note', async () => {
  mockUseIsActivitiesEnabled.mockReturnValue(false)
  await renderPane(openInvitation)
  expect(mockUseIsActivitiesEnabled).toHaveBeenCalledWith(viewerOnAcme)
  expect(paneNote().textContent).toBe(openNote.replace('in Activities', 'in Meetings'))
})

test('resolves once you are on the team', async () => {
  await renderPane(openInvitation)
  await act(async () => showInvitation(joinedInvitation))
  expect(resolvedLine()!.textContent).toBe('You joined Platform')
  expect(acceptButtons()).toHaveLength(0)
  expect(links().map(({textContent}) => textContent)).toEqual(['Go to Platform'])
  expect(links()[0]!.getAttribute('href')).toBe('/team/team1')
  expect(teamCardLine()).toBe('Invited by Ana Lopez · you joined just now')
  expect(paneNote().textContent).toBe(joinedNote)
})

test('moves focus to the resolved line after Accept', async () => {
  await renderPane(openInvitation)
  const acceptButton = acceptButtons()[0]!
  act(() => acceptButton.focus())
  expect(document.activeElement).toBe(acceptButton)
  await act(async () => showInvitation(joinedInvitation))
  expect(acceptButton.isConnected).toBe(false)
  expect(document.activeElement?.getAttribute('role')).toBe('status')
  expect(document.activeElement).toBe(resolvedLine())
  expect(
    resolvedLine()!.compareDocumentPosition(links()[0]!) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy()
})

test('keeps focus on Accept when the server refuses', async () => {
  await renderPane(openInvitation)
  const acceptButton = acceptButtons()[0]!
  act(() => acceptButton.focus())
  await act(async () => acceptButton.click())
  expect(acceptButton.getAttribute('aria-disabled')).toBe('true')
  expect(mockAcceptTeamInvitation).toHaveBeenCalledTimes(1)
  const [[{variables, onError}]] = mockAcceptTeamInvitation.mock.calls
  expect(variables).toEqual({notificationId: 'notification1', invitationToken: 'token1'})
  await act(async () =>
    onError(
      new GraphQLServerError([
        {
          name: 'GraphQLError',
          message: 'The invitation has expired',
          extensions: {code: 'CONFLICT'}
        }
      ])
    )
  )
  expect(acceptButton.getAttribute('aria-disabled')).toBe('false')
  expect(document.activeElement).toBe(acceptButton)
  expect(resolvedLine()).toBeNull()
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith(
    'addSnackbar',
    expect.objectContaining({key: 'acceptTeamInvitation:The invitation has expired'})
  )
})

test('an expired invitation offers nothing and says who can send a new one', async () => {
  await renderPane(expiredInvitation)
  expect(container.querySelector('button')).toBeNull()
  expect(resolvedLine()).toBeNull()
  expect(teamCardLine()).toBe('Invited by Ana Lopez · the invitation expired Dec 1')
  expect(paneNote().textContent).toBe(
    'The invitation to Platform has expired. Reach out to Ana Lopez at ana@acme.co to request a new one.'
  )
  expect(links().map((link) => link.getAttribute('href'))).toEqual(['mailto:ana@acme.co'])
})

test('an invitation you used before leaving offers nothing', async () => {
  await renderPane(usedInvitation)
  expect(container.querySelector('a, button')).toBeNull()
  expect(resolvedLine()).toBeNull()
  expect(teamCardLine()).toBe('Invited by Ana Lopez')
  expect(paneNote().textContent).toBe('The invitation to Platform has already been redeemed.')
})

test('reads as expired on the next minute tick', async () => {
  const setIntervalSpy = jest.spyOn(window, 'setInterval')
  try {
    await renderPane({...openInvitation, expiresAt: '2026-12-05T10:00:30'})
    expect(teamCardLine()).toBe('Invited by Ana Lopez · the invitation expires Dec 5')
    const minuteTicks = setIntervalSpy.mock.calls
      .filter(([, delay]) => delay === MIN)
      .map(([tick]) => tick)
    jest.mocked(Date.now).mockReturnValue(frozenNow + MIN)
    await act(async () => {
      for (const tick of minuteTicks) if (typeof tick === 'function') tick()
    })
    expect(acceptButtons()).toHaveLength(0)
    expect(teamCardLine()).toBe('Invited by Ana Lopez · the invitation expired Dec 5')
    expect(paneNote().textContent).toBe(
      'The invitation to Platform has expired. Reach out to Ana Lopez at ana@acme.co to request a new one.'
    )
  } finally {
    setIntervalSpy.mockRestore()
    jest.mocked(Date.now).mockReturnValue(frozenNow)
  }
})
