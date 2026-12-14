import getChatDestinationNotes from '../getChatDestinationNotes'

test('no chat tool means no note', () => {
  expect(getChatDestinationNotes([])).toEqual({meetings: null, aboutYou: null})
})

test('Slack alone posts to the channel and sends direct messages', () => {
  expect(getChatDestinationNotes(['slack'])).toEqual({
    meetings: 'Slack posts these in each team’s channel',
    aboutYou: 'Slack sends these to you as a direct message'
  })
})

test('a webhook next to Slack uses the team’s channel for what is about you', () => {
  expect(getChatDestinationNotes(['slack', 'mattermost'])).toEqual({
    meetings: 'Slack and Mattermost post these in each team’s channel',
    aboutYou: 'Slack sends these to you directly. Mattermost uses the team’s channel'
  })
})

test('webhooks alone are named together', () => {
  expect(getChatDestinationNotes(['mattermost', 'msTeams'])).toEqual({
    meetings: 'Mattermost and Microsoft Teams post these in each team’s channel',
    aboutYou: 'Mattermost and Microsoft Teams use the team’s channel'
  })
})

test('three tools are listed with a comma and an and', () => {
  expect(getChatDestinationNotes(['slack', 'mattermost', 'msTeams']).meetings).toBe(
    'Slack, Mattermost and Microsoft Teams post these in each team’s channel'
  )
})
