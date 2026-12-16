import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import GraphQLServerError from '../../../utils/relay/GraphQLServerError'
import useAnswerPageAccessRequest from '../useAnswerPageAccessRequest'

const mockExecute = jest.fn()
const mockEmit = jest.fn()
let mockSubmitting = false

jest.mock('../../../mutations/useUpdatePageAccessMutation', () => ({
  useUpdatePageAccessMutation: () => [mockExecute, mockSubmitting]
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: mockEmit}})
}))

let root: Root
let container: HTMLElement
let answerRequest: ReturnType<typeof useAnswerPageAccessRequest>[0]

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockExecute.mockClear()
  mockEmit.mockReset()
  mockSubmitting = false
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const AnswerProbe = ({requesterId}: {requesterId: string | null}) => {
  const [answer] = useAnswerPageAccessRequest('page:9', requesterId)
  answerRequest = answer
  return null
}

const renderProbe = async (requesterId: string | null) => {
  await act(async () => root.render(<AnswerProbe requesterId={requesterId} />))
}

test.each(['viewer', 'editor', null] as const)(
  "grants or denies the requester with the sharing dialog's variables (role %p)",
  async (role) => {
    await renderProbe('user:riley')
    answerRequest(role)
    expect(mockExecute).toHaveBeenCalledTimes(1)
    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: {
          pageId: 'page:9',
          role,
          subjectType: 'user',
          subjectId: 'user:riley',
          unlinkApproved: false
        }
      })
    )
  }
)

test('does nothing while a call is in flight or without a requester', async () => {
  mockSubmitting = true
  await renderProbe('user:riley')
  answerRequest('viewer')
  mockSubmitting = false
  await renderProbe(null)
  answerRequest('viewer')
  expect(mockExecute).not.toHaveBeenCalled()
})

test("shows the server's refusal, then tells the caller", async () => {
  const refusal = 'Restore this page from the trash before changing who can access it'
  const calls: string[] = []
  mockEmit.mockImplementation(() => calls.push('snack'))
  await renderProbe('user:riley')
  answerRequest('viewer', () => calls.push('refused'))
  const [{onError}] = mockExecute.mock.calls[0]!
  onError(
    new GraphQLServerError([
      {name: 'GraphQLError', message: refusal, extensions: {code: 'CONFLICT'}}
    ])
  )
  expect(mockEmit).toHaveBeenCalledWith('addSnackbar', {
    key: 'answerPageAccessRequest',
    message: refusal,
    autoDismiss: 5
  })
  expect(calls).toEqual(['snack', 'refused'])
})
