import {renderToStaticMarkup} from 'react-dom/server'
import useSwapIcebreakerQuestion from '../useSwapIcebreakerQuestion'

const mockNext = jest.fn()
const mockRestore = jest.fn()
const mockEmit = jest.fn()
jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({useMutation: () => [mockNext, false]}))
jest.mock('../../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))
jest.mock('../../../../../mutations/handlers/snackOnError', () => ({snackOnError: jest.fn()}))
jest.mock('../../../../../mutations/useRestoreIcebreakerRoundMutation', () => ({
  __esModule: true,
  default: () => [mockRestore, false]
}))

const renderSwap = (confirmReset: boolean) => {
  let swap!: ReturnType<typeof useSwapIcebreakerQuestion>[0]
  const Harness = () => {
    swap = useSwapIcebreakerQuestion('meeting', 'original', confirmReset)[0]
    return null
  }
  renderToStaticMarkup(<Harness />)
  return swap
}

beforeEach(() => jest.clearAllMocks())

it('refreshes the current kind and only offers Undo when the server reset answers', () => {
  renderSwap(false)()
  const {variables, onCompleted} = mockNext.mock.calls[0]![0]
  expect(variables).toEqual({meetingId: 'meeting', roundId: 'original', confirmReset: false})
  const phases = [{roundId: 'next', wasRestarted: false}]
  onCompleted({nextIcebreakerQuestion: {meeting: {phases}}})
  expect(mockEmit).not.toHaveBeenCalled()
})

it('switches kinds explicitly and binds Undo to the returned round', () => {
  renderSwap(true)('picture')
  const {variables, onCompleted} = mockNext.mock.calls[0]![0]
  expect(variables).toEqual({
    meetingId: 'meeting',
    roundId: 'original',
    kind: 'picture',
    confirmReset: true
  })
  const phases = [{id: 'other'}, {roundId: 'next', wasRestarted: true}]
  onCompleted({nextIcebreakerQuestion: {meeting: {phases}}})
  const [event, snackbar] = mockEmit.mock.calls[0]!
  expect(event).toBe('addSnackbar')
  snackbar.action.callback()
  expect(mockRestore).toHaveBeenCalledWith({variables: {meetingId: 'meeting', roundId: 'next'}})
})
