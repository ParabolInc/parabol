import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PreloadedQuery} from 'react-relay'
import type {AddSupportPersonMenuQuery} from '../../../../__generated__/AddSupportPersonMenuQuery.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import AddSupportPersonMenu from '../AddSupportPersonMenu'

const MAX_RENDERS = 100
let mockRenderCount = 0
let mockData = {}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  usePreloadedQuery: () => {
    mockRenderCount++
    if (mockRenderCount > MAX_RENDERS) throw new Error('AddSupportPersonMenu never settled')
    return mockData
  }
}))
jest.mock('../../../../ui/Menu/MenuItem', () => ({
  MenuItem: ({children, onSelect}: {children: ReactNode; onSelect: () => void}) => (
    <button type='button' onClick={() => onSelect()}>
      {children}
    </button>
  )
}))

const setOrganizationPeople = (people: [userId: string, preferredName: string][]) => {
  mockData = {
    viewer: {
      organization: {
        name: 'Acme',
        organizationUsers: {
          edges: people.map(([userId, preferredName]) => ({
            node: {
              id: `orgUser:${userId}`,
              role: null,
              user: {
                id: userId,
                preferredName,
                email: `${userId}@acme.co`,
                picture: `https://parabol.test/${userId}.png`
              }
            }
          }))
        }
      }
    }
  }
}

const queryRef = {} as PreloadedQuery<AddSupportPersonMenuQuery>
let root: Root
let container: HTMLElement

beforeEach(() => {
  mockRenderCount = 0
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderMenu = (memberUserIds: string[] = []) =>
  act(async () => {
    root.render(
      <AddSupportPersonMenu queryRef={queryRef} memberUserIds={memberUserIds} onAdd={jest.fn()} />
    )
  })

const typeInSearch = (text: string) =>
  act(async () => {
    const search = container.querySelector('input')!
    Object.getOwnPropertyDescriptor(happyWindow.HTMLInputElement.prototype, 'value')!.set!.call(
      search,
      text
    )
    search.dispatchEvent(new Event('input', {bubbles: true}))
  })

const shownUserIds = () =>
  Array.from(container.querySelectorAll('button')).map((button) =>
    Array.from(button.querySelectorAll('span'))
      .map(({textContent}) => textContent?.match(/^(\w+)@acme\.co$/)?.[1])
      .find(Boolean)
  )

test('a search ranks people whose name starts with it first, as the app’s other people menus do', async () => {
  setOrganizationPeople([
    ['bryan', 'Bryan Lee'],
    ['lee', 'Lee Park'],
    ['ana', 'Ana Lopez']
  ])
  await renderMenu()
  expect(shownUserIds()).toEqual(['ana', 'bryan', 'lee'])
  await typeInSearch('lee')
  expect(shownUserIds()).toEqual(['lee', 'bryan'])
  await typeInSearch('nobody')
  expect(shownUserIds()).toEqual([])
  expect(container.textContent).toContain('No people match “nobody”.')
})

test('people in the thread are left out, and the menu settles instead of re-filtering every render', async () => {
  setOrganizationPeople([['bryan', 'Bryan Lee']])
  await renderMenu(['bryan'])
  expect(shownUserIds()).toEqual([])
  expect(container.textContent).toContain('No one else in Acme.')
  setOrganizationPeople([
    ['bryan', 'Bryan Lee'],
    ['lee', 'Lee Park']
  ])
  await renderMenu([])
  await typeInSearch('lee')
  expect(shownUserIds()).toEqual(['lee', 'bryan'])
  expect(mockRenderCount).toBeLessThan(10)
})

test('a large organization shows the first 50 people', async () => {
  setOrganizationPeople(
    Array.from(
      {length: 60},
      (_, index) => [`person${index}`, `Person ${index}`] as [string, string]
    )
  )
  await renderMenu()
  expect(shownUserIds()).toHaveLength(50)
})
