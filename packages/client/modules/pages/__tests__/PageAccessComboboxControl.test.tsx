import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PageRoleEnum} from '../../../__generated__/useUpdatePageAccessMutation.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import {PageAccessComboboxControl} from '../PageAccessComboboxControl'

let root: Root | undefined

const openControl = async (props: {
  defaultRole: PageRoleEnum
  canRemove?: boolean
  noOwner?: boolean
}) => {
  const host = document.body.appendChild(document.createElement('div'))
  await act(async () => {
    root = createRoot(host)
    root.render(<PageAccessComboboxControl onClick={jest.fn()} {...props} />)
  })
  const trigger = host.firstElementChild!
  await act(async () => {
    trigger.dispatchEvent(
      new happyWindow.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true
      }) as unknown as Event
    )
    await sleep(60)
  })
  return trigger
}

afterEach(async () => {
  await act(async () => {
    root?.unmount()
    root = undefined
    await sleep(30)
  })
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const menuItems = () =>
  Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) => item.innerHTML)

test.each([
  ['owner', 'Full access'],
  ['editor', 'Can edit'],
  ['commenter', 'Can comment'],
  ['viewer', 'Can view']
] as const)('the trigger names the %s role %s', async (defaultRole, label) => {
  const trigger = await openControl({defaultRole})
  expect(trigger.textContent).toBe(label)
})

test('the menu lists each role with its words and its markup', async () => {
  await openControl({defaultRole: 'viewer'})
  expect(menuItems()).toEqual([
    '<div class="flex flex-col"><div class="text-fg-primary">Full access</div><div class="font-semibold text-fg-secondary text-xs">Share, edit, and comment</div></div>',
    '<div class="flex flex-col"><div class="text-fg-primary">Can edit</div><div class="font-semibold text-fg-secondary text-xs">Edit and comment</div></div>',
    '<div class="flex flex-col"><div class="text-fg-primary">Can comment</div><div class="font-semibold text-fg-secondary text-xs"></div></div>',
    '<div class="flex flex-col"><div class="text-fg-primary">Can view</div><div class="font-semibold text-fg-secondary text-xs"></div></div>'
  ])
})

test('the menu leaves out Full access when there is no owner role to give', async () => {
  await openControl({defaultRole: 'viewer', noOwner: true})
  expect(menuItems().map((item) => item.match(/text-fg-primary">([^<]*)</)![1])).toEqual([
    'Can edit',
    'Can comment',
    'Can view'
  ])
})

test('the menu ends with Remove when the role can be removed', async () => {
  await openControl({defaultRole: 'viewer', canRemove: true})
  const items = menuItems()
  expect(items).toHaveLength(5)
  expect(items[4]).toBe('<div class="flex flex-col font-bold"><div>Remove</div></div>')
})
