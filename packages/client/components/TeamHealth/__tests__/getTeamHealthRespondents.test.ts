import {getTeamHealthRespondents} from '../getTeamHealthRespondents'

test('everyone on the team but spectators, as progress respondents', () => {
  const teamMembers = [
    {userId: 'maya', user: {preferredName: 'Maya', picture: 'maya.png'}},
    {userId: 'sam', user: {preferredName: 'Sam', picture: 'sam.png'}},
    {userId: 'lee', user: {preferredName: 'Lee', picture: 'lee.png'}}
  ]
  const meetingMembers = [
    {userId: 'maya', isSpectating: true},
    {userId: 'sam', isSpectating: false}
  ]
  expect(getTeamHealthRespondents(teamMembers, meetingMembers)).toEqual([
    {userId: 'sam', preferredName: 'Sam', picture: 'sam.png'},
    {userId: 'lee', preferredName: 'Lee', picture: 'lee.png'}
  ])
})
