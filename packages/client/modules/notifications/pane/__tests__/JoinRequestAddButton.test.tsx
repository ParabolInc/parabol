import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {RelayEnvironmentProvider} from 'react-relay'
import {
  Environment,
  type GraphQLResponse,
  Network,
  Observable,
  RecordSource,
  Store,
  type Variables
} from 'relay-runtime'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../../../utils/relay/GraphQLServerError'
import JoinRequestAddButton from '../JoinRequestAddButton'

const mockEmit = jest.fn()
const mockSetNotificationStatus = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual('../../../../__generated__/useAcceptRequestToJoinDomainMutation.graphql')
      .default
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))

const MEMBERS_BY_NAME_STORAGE_KEY = 'teamMembers(sortBy:"preferredName")'
const leadMember = {id: 'teamMember:lead1', userId: 'lead1', createdAt: '2026-01-05T09:00:00'}
const kaiMember = {id: 'teamMember:kai1', userId: 'kai1', createdAt: '2026-12-05T10:00:00'}
const kaiAddedToPlatformAnswer = {
  acceptRequestToJoinDomain: {
    viewer: {id: 'lead1', domainJoinRequest: null},
    domainJoinRequest: {
      id: 'request1',
      teams: [{id: 'team1', name: 'Platform', teamMembers: [leadMember, kaiMember]}]
    }
  }
}
const requestExpired = () =>
  new GraphQLServerError([
    {name: 'GraphQLError', message: 'Request expired', extensions: {code: 'CONFLICT'}}
  ])

let root: Root
let container: HTMLElement
let environment: Environment
let consoleError: jest.SpyInstance
let sentVariables: Variables[]
let answerAccept: (response: GraphQLResponse) => void
let refuseAccept: (error: Error) => void

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockEmit.mockClear()
  mockSetNotificationStatus.mockClear()
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  sentVariables = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  environment = new Environment({
    network: Network.create((_request, variables) =>
      Observable.create<GraphQLResponse>((sink) => {
        sentVariables.push(variables)
        answerAccept = (response) => {
          sink.next(response)
          sink.complete()
        }
        refuseAccept = (error) => sink.error(error)
      })
    ),
    store: new Store(
      new RecordSource({
        request1: {
          __id: 'request1',
          __typename: 'DomainJoinRequest',
          id: 'request1',
          teams: {__refs: ['team1']}
        },
        team1: {
          __id: 'team1',
          __typename: 'Team',
          id: 'team1',
          name: 'Platform',
          [MEMBERS_BY_NAME_STORAGE_KEY]: {__refs: [leadMember.id]}
        },
        [leadMember.id]: {__id: leadMember.id, __typename: 'TeamMember', ...leadMember}
      })
    )
  })
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

const renderAddButton = async (teamIds: readonly string[]) => {
  await act(async () =>
    root.render(
      <RelayEnvironmentProvider environment={environment}>
        <JoinRequestAddButton
          requestId='request1'
          notificationId='notification1'
          teamIds={teamIds}
        />
      </RelayEnvironmentProvider>
    )
  )
}

const addButton = () => container.querySelector('button')!
const clickAdd = async () => {
  await act(async () => addButton().click())
}
const storedRecord = (recordId: string) => environment.getStore().getSource().get(recordId)

test('waits for a pick', async () => {
  await renderAddButton([])
  expect(addButton().textContent).toBe('Pick a team')
  expect(addButton().getAttribute('aria-disabled')).toBe('true')
  expect(addButton().disabled).toBe(false)
  await clickAdd()
  expect(sentVariables).toEqual([])
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  expect(mockEmit).not.toHaveBeenCalled()
})

test('a locked Add stays faded, but shows its whole focus ring when reached by keyboard', async () => {
  await renderAddButton([])
  expect(addButton().getAttribute('aria-disabled')).toBe('true')
  act(() => addButton().focus())
  expect(document.activeElement).toBe(addButton())
  const addClasses = addButton().className.split(' ')
  expect(addClasses).toEqual(
    expect.arrayContaining([
      'aria-disabled:opacity-50',
      'aria-disabled:focus-visible:opacity-100',
      'focus-visible:outline-accent-strong'
    ])
  )
})

test.each([
  {teamIds: ['team1'], addLabel: 'Add to 1 team'},
  {teamIds: ['team1', 'team2'], addLabel: 'Add to 2 teams'}
])('counts the picked teams: $addLabel', async ({teamIds, addLabel}) => {
  await renderAddButton(teamIds)
  expect(addButton().textContent).toBe(addLabel)
  expect(addButton().getAttribute('aria-disabled')).toBe('false')
})

test('adds the picked teams and marks the notification clicked', async () => {
  await renderAddButton(['team1', 'team2'])
  await clickAdd()
  expect(sentVariables).toEqual([{requestId: 'request1', teamIds: ['team1', 'team2']}])
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  await act(async () => answerAccept({data: kaiAddedToPlatformAnswer}))
  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
  expect(mockSetNotificationStatus).toHaveBeenCalledWith({
    variables: {notificationId: 'notification1', status: 'CLICKED'}
  })
  expect(mockEmit).not.toHaveBeenCalled()
})

test("records the new member from Add's answer, for a lead on another domain", async () => {
  await renderAddButton(['team1'])
  await clickAdd()
  await act(async () => answerAccept({data: kaiAddedToPlatformAnswer}))
  expect(storedRecord('team1')?.[MEMBERS_BY_NAME_STORAGE_KEY]).toEqual({
    __refs: [leadMember.id, kaiMember.id]
  })
  expect(storedRecord(kaiMember.id)?.createdAt).toBe('2026-12-05T10:00:00')
})

test('waits while adding', async () => {
  await renderAddButton(['team1'])
  await clickAdd()
  expect(addButton().getAttribute('aria-disabled')).toBe('true')
  expect(addButton().disabled).toBe(false)
  expect(addButton().className).toContain('aria-disabled:opacity-50')
  expect(addButton().className).toContain('focus-visible:outline-accent-strong')
  await clickAdd()
  expect(sentVariables).toHaveLength(1)
  await act(async () => answerAccept({data: kaiAddedToPlatformAnswer}))
  expect(addButton().getAttribute('aria-disabled')).toBe('false')
  expect(mockSetNotificationStatus).toHaveBeenCalledTimes(1)
})

test("snacks a refusal in the server's words", async () => {
  await renderAddButton(['team1', 'team2'])
  act(() => addButton().focus())
  await clickAdd()
  await act(async () => refuseAccept(requestExpired()))
  expect(mockEmit).toHaveBeenCalledTimes(1)
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'acceptRequestToJoinDomainError',
    message: 'Request expired',
    autoDismiss: 5
  })
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
  expect(addButton().getAttribute('aria-disabled')).toBe('false')
  expect(addButton().textContent).toBe('Add to 2 teams')
  expect(document.activeElement).toBe(addButton())
})
