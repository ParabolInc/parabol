import '../../tiptap/extensions/__tests__/installHappyDom'
import {happyWindow} from '../../tiptap/extensions/__tests__/installHappyDom'
import hasOpenOverlay from '../hasOpenOverlay'

afterEach(() => {
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const appendWithRole = (role: string) => {
  const element = document.createElement('div')
  element.setAttribute('role', role)
  document.body.appendChild(element)
}

test('is false on an empty body', () => {
  expect(hasOpenOverlay(document)).toBe(false)
})

test('is false with only a menu button, a tooltip and a status', () => {
  const helpButton = document.createElement('button')
  helpButton.setAttribute('aria-haspopup', 'menu')
  document.body.appendChild(helpButton)
  appendWithRole('tooltip')
  appendWithRole('status')
  expect(hasOpenOverlay(document)).toBe(false)
})

test.each(['menu', 'dialog', 'alertdialog'])('is true with an open %s', (role) => {
  appendWithRole(role)
  expect(hasOpenOverlay(document)).toBe(true)
})
