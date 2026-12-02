import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {OrgUserRole} from '../../../../__generated__/StaffThreadHeader_thread.graphql'
import SupportThreadPersonRow from '../SupportThreadPersonRow'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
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

const render = (orgRole: OrgUserRole | null) => {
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

test('a person with a role reads their name, then role and email, and their initials stand in for a picture still loading after 200 ms', async () => {
  const text = render('BILLING_LEADER')
  expect(text).toContain('Ana Lopez')
  expect(text).toContain('Billing Leader · ana@acme.co')
  const avatar = container.querySelector('[aria-hidden="true"]')!
  expect(avatar.textContent).toBe('')
  await act(async () => {
    await wait(250)
  })
  expect(avatar.textContent).toBe('AL')
})

test('a person with no role reads their email alone', () => {
  const text = render(null)
  expect(text).toContain('ana@acme.co')
  expect(text).not.toContain('·')
})
