import connectionFromTemplateArray from '../connectionFromTemplateArray'

const templates = ['a', 'b', 'c', 'd', 'e'].map((id) => ({id, createdAt: new Date(0)}))
const ids = (connection: ReturnType<typeof connectionFromTemplateArray>) =>
  connection.edges.map(({node}) => node.id)

test('the first page starts at the top', () => {
  const page = connectionFromTemplateArray(templates, 2)
  expect(ids(page)).toEqual(['a', 'b'])
  expect(page.pageInfo).toMatchObject({endCursor: 'b', hasNextPage: true})
})

test('the next page starts after the cursor and holds first templates', () => {
  const page = connectionFromTemplateArray(templates, 2, 'b')
  expect(ids(page)).toEqual(['c', 'd'])
  expect(page.pageInfo).toMatchObject({startCursor: 'c', endCursor: 'd', hasNextPage: true})
})

test('the last page has no next page', () => {
  const page = connectionFromTemplateArray(templates, 2, 'd')
  expect(ids(page)).toEqual(['e'])
  expect(page.pageInfo.hasNextPage).toBe(false)
})

test('paging through every template returns each one once', () => {
  const seen: string[] = []
  let after: string | undefined
  let hasNextPage = true
  for (let pageCount = 0; hasNextPage && pageCount <= templates.length; pageCount++) {
    const page = connectionFromTemplateArray(templates, 2, after)
    seen.push(...ids(page))
    after = page.pageInfo.endCursor
    hasNextPage = page.pageInfo.hasNextPage
  }
  expect(seen).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect(hasNextPage).toBe(false)
})

test('a page that reaches the end exactly has no next page', () => {
  const page = connectionFromTemplateArray(templates, 5)
  expect(ids(page)).toHaveLength(5)
  expect(page.pageInfo.hasNextPage).toBe(false)
})

test('an unknown cursor starts from the top', () => {
  expect(ids(connectionFromTemplateArray(templates, 2, 'gone'))).toEqual(['a', 'b'])
})

test('no templates gives an empty last page', () => {
  const page = connectionFromTemplateArray([], 2)
  expect(page.edges).toEqual([])
  expect(page.pageInfo).toMatchObject({endCursor: '', hasNextPage: false})
})
