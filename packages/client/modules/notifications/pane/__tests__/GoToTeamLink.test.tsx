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

const renderLink = async (
  teamName = 'Platform',
  loaders: Record<string, () => Promise<unknown>> = {}
) => {
  const router = createTestRouter({
    routes: {'/notifications': null, '/team/$teamId': null},
    rootComponent: () => (
      <>
        <GoToTeamLink teamId='team1' teamName={teamName} />
        <Outlet />
      </>
    ),
    initialEntry: '/notifications',
    loaders
  })
  router.update({defaultPreload: 'intent', defaultPreloadDelay: 0})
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
  expect(link.className.split(' ')).toEqual(
    expect.arrayContaining(['border-hairline-strong', 'focus-visible:outline-accent-strong'])
  )

  await click(link)

  expect(router.state.location.pathname).toBe('/team/team1')
})

test('loads nothing on hover', async () => {
  const loadTeam = jest.fn(async () => null)
  await renderLink('Platform', {'/team/$teamId': loadTeam})
  const link = container.querySelector('a')!

  await act(async () => {
    link.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}))
    link.focus()
    link.dispatchEvent(new Event('touchstart', {bubbles: true}))
    await sleep(50)
  })
  expect(loadTeam).not.toHaveBeenCalled()

  await click(link)
  expect(loadTeam).toHaveBeenCalledTimes(1)
})

test('wraps a long team name instead of running off the pane', async () => {
  await renderLink('The Extremely Long Platform Reliability Guild Team')
  const linkClassNames = container.querySelector('a')!.className.split(' ')
  expect(linkClassNames).toEqual(
    expect.arrayContaining(['whitespace-normal', 'h-auto', 'min-h-9', 'max-w-full', 'py-2'])
  )
  expect(linkClassNames).not.toContain('whitespace-nowrap')
  expect(linkClassNames).not.toContain('h-9')
})
