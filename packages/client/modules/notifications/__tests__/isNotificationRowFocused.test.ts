import '../../../tiptap/extensions/__tests__/installHappyDom'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import getNotificationRowElementId from '../getNotificationRowElementId'
import isNotificationRowFocused from '../isNotificationRowFocused'

afterEach(() => {
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const appendFocusable = (id: string) => {
  const link = document.createElement('a')
  link.href = '/notifications'
  link.id = id
  document.body.appendChild(link)
  return link
}

test('is true while the row of a listed notification has focus', () => {
  appendFocusable(getNotificationRowElementId('n1'))
  appendFocusable(getNotificationRowElementId('n2')).focus()
  expect(isNotificationRowFocused(['n1', 'n2'])).toBe(true)
})

test('is false while the row of an unlisted notification has focus', () => {
  appendFocusable(getNotificationRowElementId('n3')).focus()
  expect(isNotificationRowFocused(['n1', 'n2'])).toBe(false)
})

test('is false while something other than a row has focus', () => {
  appendFocusable(getNotificationRowElementId('n1'))
  appendFocusable('search').focus()
  expect(isNotificationRowFocused(['n1'])).toBe(false)
})

test('is false while nothing has focus', () => {
  appendFocusable(getNotificationRowElementId('n1'))
  expect(isNotificationRowFocused(['n1'])).toBe(false)
})
