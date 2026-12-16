import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PageSharedWith_page$key} from '../../../../__generated__/PageSharedWith_page.graphql'
import {MAX_SHARED_AVATARS} from '../../../../components/TeamPrompt/structured/TeamUpdatesAvatarStack'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import PageSharedWith from '../PageSharedWith'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../components/Avatar/Avatar', () => ({
  __esModule: true,
  default: ({alt}: {alt: string}) => jest.requireActual('react').createElement('img', {alt})
}))

let root: Root
let container: HTMLElement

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
  container.remove()
})

const sharedWithPerson = (preferredName: string) => ({
  user: {id: `user:${preferredName}`, preferredName, picture: `${preferredName}.png`}
})
const noOneElse = {users: [], guests: [], teams: [], organizations: []}

const renderSharedWith = async (access: object) => {
  const page = {access: {...noOneElse, ...access}} as unknown as PageSharedWith_page$key
  await act(async () => root.render(<PageSharedWith page={page} />))
}

const avatarNames = () => Array.from(container.querySelectorAll('img'), ({alt}) => alt)

test('counts everyone the Page is shared with and shows the people', async () => {
  await renderSharedWith({
    users: [sharedWithPerson('Ana Lopez'), sharedWithPerson('Ben Ito')],
    teams: [{team: {id: 'team:alpha'}}],
    guests: [{email: 'kim@globex.com'}]
  })
  expect(container.textContent).toBe('Shared with 4')
  expect(avatarNames()).toEqual(['Ana Lopez', 'Ben Ito'])
})

test('more than MAX_SHARED_AVATARS people show the rest as a count', async () => {
  const extraPeopleCount = 2
  const people = Array.from({length: MAX_SHARED_AVATARS + extraPeopleCount}, (_, personIndex) =>
    sharedWithPerson(`Person ${personIndex + 1}`)
  )
  await renderSharedWith({users: people, organizations: [{organization: {id: 'org:acme'}}]})
  expect(avatarNames()).toHaveLength(MAX_SHARED_AVATARS)
  expect(container.textContent).toBe(
    `+${extraPeopleCount}Shared with ${MAX_SHARED_AVATARS + extraPeopleCount + 1}`
  )
})

test("says nothing when the viewer can't see who it is shared with", async () => {
  await renderSharedWith({})
  expect(container.innerHTML).toBe('')
})
