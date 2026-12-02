import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import SupportThreadPersonRow from '../SupportThreadPersonRow'

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const render = (orgRole: 'BILLING_LEADER' | 'ORG_ADMIN' | null) => {
  act(() => {
    root.render(
      <SupportThreadPersonRow
        name='Ana Lopez'
        picture='https://parabol.test/ana.png'
        email='ana@acme.co'
        orgRole={orgRole}
      />
    )
  })
  return container.textContent ?? ''
}

test('a person with a role reads their name, then role and email, with their initials as the avatar', () => {
  const text = render('BILLING_LEADER')
  expect(text).toContain('Ana Lopez')
  expect(text).toContain('Billing leader · ana@acme.co')
  expect(text).toContain('AL')
})

test('a person with no role reads their email alone', () => {
  const text = render(null)
  expect(text).toContain('ana@acme.co')
  expect(text).not.toContain('·')
})
