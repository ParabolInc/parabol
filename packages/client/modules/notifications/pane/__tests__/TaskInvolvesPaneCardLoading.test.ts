import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'

let mockTaskCardLoadCount = 0

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('../../../../components/NullableTask/NullableTask', () => {
  mockTaskCardLoadCount += 1
  return {__esModule: true, default: () => null}
})

beforeAll(() => {
  Object.assign(globalThis, {__APP_VERSION__: '0.0.0'})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test('loading the pane picker and the task pane loads no task card code until a task shows', async () => {
  await import('../NotificationDetailPicker')
  await import('../TaskInvolvesPane')
  expect(mockTaskCardLoadCount).toBe(0)
  await import('../../../../components/NullableTask/NullableTask')
  expect(mockTaskCardLoadCount).toBe(1)
})
