import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Outlet, RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import GoToTeamLink from '../GoToTeamLink'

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
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return router
}

const click = async (element: HTMLElement) => {
  await act(async () => {
    element.click()
    await sleep(10)
  })
}

test('opens the team', async () => {
  const router = await renderLink()
  const link = container.querySelector('a')!
  expect(link.getAttribute('href')).toBe('/team/team1')
  expect(link.textContent).toBe('Go to Platform')

  await click(link)

  expect(router.state.location.pathname).toBe('/team/team1')
})
