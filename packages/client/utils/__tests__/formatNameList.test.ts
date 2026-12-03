import formatNameList from '../formatNameList'

test.each([
  [['Ana'], 'Ana'],
  [['Ana', 'Bo'], 'Ana and Bo'],
  [['Ana', 'Bo', 'Cy'], 'Ana, Bo, and Cy']
])('%j reads %j', (names, nameList) => {
  expect(formatNameList(names)).toBe(nameList)
})
