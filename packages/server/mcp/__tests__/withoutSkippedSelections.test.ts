import {costLimitRule} from '@escape.tech/graphql-armor-cost-limit'
import fs from 'fs'
import {buildSchema, parse, specifiedRules, validate} from 'graphql'
import path from 'path'
import withoutSkippedSelections from '../withoutSkippedSelections'

const schema = buildSchema(
  fs.readFileSync(path.join(__dirname, '../../graphql/public/schema.graphql'), 'utf8')
)
const pokerMeeting = parse(
  fs.readFileSync(path.join(__dirname, '../operations/GetPokerMeeting.graphql'), 'utf8')
)

const getCost = (query: string) => {
  let cost = 0
  const errors = validate(schema, parse(query), [
    ...specifiedRules,
    costLimitRule({maxCost: Infinity, onAccept: [(_context, {n}) => (cost = Math.round(n))]})
  ])
  expect(errors).toEqual([])
  return cost
}

test('leaves out what @include and @skip exclude, and the variables only they used', () => {
  const document = parse(`
    query Q($id: ID!, $withName: Boolean = false, $withoutEmail: Boolean = false) {
      user(id: $id) { id name @include(if: $withName) email @skip(if: $withoutEmail) }
    }
  `)
  expect(
    withoutSkippedSelections(document, {id: '1', withName: false, withoutEmail: true})
  ).toBe(`query Q($id: ID!) {
  user(id: $id) {
    id
  }
}`)
  expect(
    withoutSkippedSelections(document, {id: '1', withName: true, withoutEmail: false})
  ).toContain('name @include(if: $withName)\n    email @skip(if: $withoutEmail)')
})

test('a starter agent can read a poker meeting, vote and read the votes in one minute, and read issue links on request', () => {
  const defaultRead = getCost(
    withoutSkippedSelections(pokerMeeting, {showVotes: false, showIssueLinks: false})
  )
  const votesRead = getCost(
    withoutSkippedSelections(pokerMeeting, {showVotes: true, showIssueLinks: false})
  )
  const linksRead = getCost(
    withoutSkippedSelections(pokerMeeting, {showVotes: false, showIssueLinks: true})
  )
  const getMeAndListMeetingsAndVote = 16 + 55 + 7
  expect(getMeAndListMeetingsAndVote + defaultRead + votesRead).toBeLessThanOrEqual(500)
  expect(linksRead).toBeLessThanOrEqual(300)
})
