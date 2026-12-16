import graphql from 'babel-plugin-relay/macro'

// Every payload that adds a team to viewer.teams spreads this, so the pages that list those teams never read a partial one
graphql`
  fragment ViewerTeamsFrag_team on Team {
    ...DashNavListTeam
    ...LeftNavTeamLink_team
    ...MeetingsDashActiveMeetings
    ...PublicTeamsFrag_team
    membersByName: teamMembers(sortBy: "preferredName") {
      id
      userId
      user {
        id
        preferredName
      }
    }
  }
`
