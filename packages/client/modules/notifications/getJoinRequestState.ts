import graphql from 'babel-plugin-relay/macro'

graphql`
  fragment getJoinRequestState_domainJoinRequest on DomainJoinRequest {
    id
    teams {
      id
      name
      teamMembers(sortBy: "preferredName") {
        id
        userId
        createdAt
      }
    }
  }
`

export interface JoinRequestTeam {
  id: string
  name: string
  memberCount: number
  isRequesterOn: boolean
}

export interface JoinedTeam {
  id: string
  name: string
  joinedAt: string
}

export type JoinRequestState =
  | {kind: 'missing'}
  | {kind: 'noTeams'}
  | {kind: 'open'; teams: JoinRequestTeam[]}
  | {kind: 'joined'; joinedTeams: JoinedTeam[]}

interface JoinRequestNotification {
  createdAt: string
  requestCreatedBy: string
  domainJoinRequest:
    | {
        teams: ReadonlyArray<{
          id: string
          name: string
          teamMembers: ReadonlyArray<{userId: string; createdAt: string}>
        }>
      }
    | null
    | undefined
}

const compareNames = (first: {name: string}, second: {name: string}) =>
  first.name.localeCompare(second.name)

const getJoinRequestState = (notification: JoinRequestNotification): JoinRequestState => {
  const {createdAt, requestCreatedBy, domainJoinRequest} = notification
  if (!domainJoinRequest) return {kind: 'missing'}
  if (domainJoinRequest.teams.length === 0) return {kind: 'noTeams'}
  const requestTime = new Date(createdAt).getTime()
  const allTeamsWithRequesterMember = [...domainJoinRequest.teams]
    .sort(compareNames)
    .map((team) => ({
      team,
      requesterMember: team.teamMembers.find(({userId}) => userId === requestCreatedBy)
    }))
  const joinedTeams = allTeamsWithRequesterMember.flatMap(({team, requesterMember}) =>
    requesterMember && new Date(requesterMember.createdAt).getTime() >= requestTime
      ? [{id: team.id, name: team.name, joinedAt: requesterMember.createdAt}]
      : []
  )
  if (joinedTeams.length > 0) return {kind: 'joined', joinedTeams}
  return {
    kind: 'open',
    teams: allTeamsWithRequesterMember.map(({team, requesterMember}) => ({
      id: team.id,
      name: team.name,
      memberCount: team.teamMembers.length,
      isRequesterOn: requesterMember !== undefined
    }))
  }
}

export default getJoinRequestState
