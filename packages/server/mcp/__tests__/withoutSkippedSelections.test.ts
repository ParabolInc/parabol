import {parse, print} from 'graphql'
import withoutSkippedSelections from '../withoutSkippedSelections'

const document = parse(`
  query Q($id: ID!, $withName: Boolean = false, $withoutEmail: Boolean = false) {
    user(id: $id) {
      id
      name @include(if: $withName)
      email @skip(if: $withoutEmail)
      ... on Admin @include(if: $withName) {
        role
      }
    }
  }
`)

test('leaves out what @include and @skip exclude, and the variables only they used', () => {
  expect(
    withoutSkippedSelections(document, {id: '1', withName: false, withoutEmail: true})
  ).toBe(`query Q($id: ID!) {
  user(id: $id) {
    id
  }
}`)
})

test('keeps what @include and @skip let through, and the variables they use', () => {
  expect(withoutSkippedSelections(document, {id: '1', withName: true, withoutEmail: false})).toBe(
    print(document)
  )
})
