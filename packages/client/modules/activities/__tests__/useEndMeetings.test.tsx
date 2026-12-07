import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {Environment, Network, RecordSource, Store} from 'relay-runtime'
import GraphQLServerError from '~/utils/relay/GraphQLServerError'
import useEndMeetings, {type EndableMeeting} from '../useEndMeetings'

const mockEndRetrospective = jest.fn()
const mockEndTeamHealth = jest.fn()
const mockNavigate = jest.fn()
let mockEnvironment: Environment

jest.mock('~/components/Recurrence/EndRecurringMeetingModal', () => ({
  EndMeetingMutationLookup: {
    retrospective: (...endArgs: unknown[]) => mockEndRetrospective(...endArgs),
    teamHealth: null
  }
}))
jest.mock('~/mutations/useEndTeamHealthMutation', () => ({
  __esModule: true,
  default: () => [mockEndTeamHealth, false]
}))
jest.mock('~/hooks/useAtmosphere', () => ({__esModule: true, default: () => mockEnvironment}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  useNavigate: () => mockNavigate
}))

let mountedRoot: Root | null = null

beforeEach(() => {
  mockEnvironment = new Environment({
    network: Network.create(() => Promise.reject(new Error('no network in tests'))),
    store: new Store(
      new RecordSource({
        alpha: {
          __id: 'alpha',
          __typename: 'Team',
          id: 'alpha',
          activeMeetings: {__refs: ['a', 'b']}
        },
        a: {__id: 'a', __typename: 'RetrospectiveMeeting', id: 'a'},
        b: {__id: 'b', __typename: 'RetrospectiveMeeting', id: 'b'}
      })
    )
  })
})

afterEach(() => {
  act(() => mountedRoot?.unmount())
  mountedRoot = null
  jest.clearAllMocks()
})

interface ProbeProps {
  latestEndMeeting: {current: ReturnType<typeof useEndMeetings> | null}
}

const EndMeetingsProbe = (props: ProbeProps) => {
  props.latestEndMeeting.current = useEndMeetings()
  return null
}

const renderEndMeeting = () => {
  const latestEndMeeting: ProbeProps['latestEndMeeting'] = {current: null}
  const root = createRoot(document.createElement('div'))
  mountedRoot = root
  act(() => root.render(<EndMeetingsProbe latestEndMeeting={latestEndMeeting} />))
  return latestEndMeeting.current!
}

const retro = (id: string): EndableMeeting => ({id, meetingType: 'retrospective', teamId: 'alpha'})
const conflictError = new GraphQLServerError([
  {name: 'GraphQLError', message: 'Meeting already ended', extensions: {code: 'CONFLICT'}}
])
const activeMeetingRefs = () => mockEnvironment.getStore().getSource().get('alpha')?.activeMeetings

test('resolves ended when the end answers, passing its own handlers so no snackbar pops', async () => {
  const outcome = renderEndMeeting()(retro('a'))
  expect(mockEndRetrospective).toHaveBeenCalledWith(
    mockEnvironment,
    {meetingId: 'a'},
    {onCompleted: expect.any(Function), onError: expect.any(Function), navigate: mockNavigate}
  )
  mockEndRetrospective.mock.calls[0][2].onCompleted({}, null)
  expect(await outcome).toBe('ended')
})

test('counts a meeting someone else already ended as ended, and takes its row off the team', async () => {
  const outcome = renderEndMeeting()(retro('a'))
  mockEndRetrospective.mock.calls[0][2].onError(conflictError)
  expect(await outcome).toBe('alreadyEnded')
  expect(activeMeetingRefs()).toEqual({__refs: ['b']})
})

test('counts any other error as failed, and keeps the row', async () => {
  const outcome = renderEndMeeting()(retro('a'))
  mockEndRetrospective.mock.calls[0][2].onError(new Error('socket closed'))
  expect(await outcome).toBe('failed')
  expect(activeMeetingRefs()).toEqual({__refs: ['a', 'b']})
})

test('ends Team Health through its hook, with the same handlers', async () => {
  const outcome = renderEndMeeting()({id: 'health', meetingType: 'teamHealth', teamId: 'alpha'})
  const [teamHealthConfig] = mockEndTeamHealth.mock.calls[0]
  expect(teamHealthConfig.variables).toEqual({meetingId: 'health'})
  teamHealthConfig.onError(conflictError)
  expect(await outcome).toBe('alreadyEnded')
  expect(mockEndRetrospective).not.toHaveBeenCalled()
})

test('fails a meeting type with no end mutation, sending nothing', async () => {
  const outcome = renderEndMeeting()({id: 'p', meetingType: 'poker', teamId: 'alpha'})
  expect(await outcome).toBe('failed')
  expect(mockEndRetrospective).not.toHaveBeenCalled()
  expect(mockEndTeamHealth).not.toHaveBeenCalled()
})
