import {sendPublic, signUp} from './common'
import {createPersonalAccessToken} from './mcpClient'

const CREATE_PAGE = `
  mutation CreatePage($teamId: ID) {
    createPage(teamId: $teamId) {
      page {
        id
      }
    }
  }
`

const UPDATE_PAGE_ACCESS = `
  mutation UpdatePageAccess($pageId: ID!, $subjectType: PageSubjectEnum!, $subjectId: ID!, $role: PageRoleEnum) {
    updatePageAccess(pageId: $pageId, subjectType: $subjectType, subjectId: $subjectId, role: $role) {
      page {
        id
        title
        access {
          viewer
          public
        }
      }
      pageSection
    }
  }
`

const UPDATE_PAGE = `
  mutation UpdatePage($pageId: ID!, $sortOrder: String!, $sourceSection: PageSectionEnum, $targetSection: PageSectionEnum, $teamId: ID) {
    updatePage(pageId: $pageId, sortOrder: $sortOrder, sourceSection: $sourceSection, targetSection: $targetSection, teamId: $teamId) {
      page {
        id
        title
        access {
          viewer
          public
        }
      }
      pageSection
    }
  }
`

const createPage = async (cookie: string, teamId?: string) => {
  const res = await sendPublic({query: CREATE_PAGE, variables: {teamId}, cookie})
  return res.data.createPage.page.id as string
}

const updatePageAccess = (
  cookie: string,
  variables: {pageId: string; subjectType: string; subjectId: string; role: string | null}
) => sendPublic({query: UPDATE_PAGE_ACCESS, variables, cookie})

test('the public link in a payload is the one the mutation just set', async () => {
  const owner = await signUp()
  const pageId = await createPage(owner.cookie)
  const setPublic = (role: string | null) =>
    updatePageAccess(owner.cookie, {pageId, subjectType: 'external', subjectId: '*', role})
  const payloads = [await setPublic('viewer'), await setPublic('editor'), await setPublic(null)]
  expect(payloads.map(({data}) => data.updatePageAccess)).toEqual([
    {
      pageSection: 'shared',
      page: {id: pageId, title: '', access: {viewer: 'owner', public: 'viewer'}}
    },
    {
      pageSection: 'shared',
      page: {id: pageId, title: '', access: {viewer: 'owner', public: 'editor'}}
    },
    {pageSection: 'private', page: {id: pageId, title: '', access: {viewer: 'owner', public: null}}}
  ])
})

test('an owner who lowers their own role sees it in the payload', async () => {
  const [owner, coOwner] = await Promise.all([signUp(), signUp()])
  const pageId = await createPage(owner.cookie)
  await updatePageAccess(owner.cookie, {
    pageId,
    subjectType: 'user',
    subjectId: coOwner.userId,
    role: 'owner'
  })
  const lowered = await updatePageAccess(owner.cookie, {
    pageId,
    subjectType: 'user',
    subjectId: owner.userId,
    role: 'viewer'
  })
  expect(lowered).toEqual({
    data: {
      updatePageAccess: {
        pageSection: 'shared',
        page: {id: pageId, title: '', access: {viewer: 'viewer', public: null}}
      }
    }
  })
})

test('an owner who removes their own access sees it in the payload', async () => {
  const [owner, coOwner] = await Promise.all([signUp(), signUp()])
  const pageId = await createPage(owner.cookie)
  await updatePageAccess(owner.cookie, {
    pageId,
    subjectType: 'user',
    subjectId: coOwner.userId,
    role: 'owner'
  })
  const removed = await updatePageAccess(owner.cookie, {
    pageId,
    subjectType: 'user',
    subjectId: owner.userId,
    role: null
  })
  // the payload still shows the page they just left: its rule and section read their role from before the change
  expect(removed).toEqual({
    data: {
      updatePageAccess: {
        pageSection: 'private',
        page: {id: pageId, title: '', access: {viewer: null, public: null}}
      }
    }
  })
})

test('making a public team page private drops its public link from the payload', async () => {
  const owner = await signUp()
  const pageId = await createPage(owner.cookie, owner.teamId)
  await updatePageAccess(owner.cookie, {
    pageId,
    subjectType: 'external',
    subjectId: '*',
    role: 'viewer'
  })
  const moved = await sendPublic({
    query: UPDATE_PAGE,
    variables: {pageId, sortOrder: 'a0', sourceSection: 'team', targetSection: 'private'},
    cookie: owner.cookie
  })
  expect(moved).toEqual({
    data: {
      updatePage: {
        pageSection: 'private',
        page: {id: pageId, title: '', access: {viewer: 'owner', public: null}}
      }
    }
  })
})

test('an access token changing the public link reads the new link in the payload', async () => {
  const owner = await signUp()
  const pageId = await createPage(owner.cookie)
  const token = await createPersonalAccessToken(['PAGES_READ', 'PAGES_WRITE'], {
    cookie: owner.cookie
  })
  const setPublic = (role: string | null) =>
    sendPublic({
      query: UPDATE_PAGE_ACCESS,
      variables: {pageId, subjectType: 'external', subjectId: '*', role},
      bearerToken: token
    })
  const payloads = [await setPublic('viewer'), await setPublic(null)]
  expect(payloads.map(({data}) => data.updatePageAccess)).toEqual([
    {
      pageSection: 'shared',
      page: {id: pageId, title: '', access: {viewer: 'owner', public: 'viewer'}}
    },
    {pageSection: 'private', page: {id: pageId, title: '', access: {viewer: 'owner', public: null}}}
  ])
})
