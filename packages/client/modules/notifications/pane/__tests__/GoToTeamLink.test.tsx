import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Outlet} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import GoToTeamLink from '../GoToTeamLink'
import {clickThroughRouter, renderRouter} from './setUpPaneInRouter'

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderLink = async () => {
  const router = createTestRouter({
    routes: {'/inbox': null, '/team/$teamId': null},
    rootComponent: () => (
      <>
        <GoToTeamLink teamId='team1' teamName='Platform' />
        <Outlet />
      </>
    ),
    initialEntry: '/inbox'
  })
  await renderRouter(root, router)
  return router
}

test('opens the team', async () => {
  const router = await renderLink()
  const link = container.querySelector('a')!
  expect(link.getAttribute('href')).toBe('/team/team1')
  expect(link.textContent).toBe('Go to Platform')

  await clickThroughRouter(router, link)

  expect(router.state.location.pathname).toBe('/team/team1')
})
