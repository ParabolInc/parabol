import type {ViewerTeam} from './integrationLoginTypes'

/** A team holds one Slack workspace per person, so a new workspace can only go to a team without one, or it would replace that team's */
const getTeamsWithoutSlack = (viewerTeams: readonly ViewerTeam[]) =>
  viewerTeams
    .filter((team) => !team.viewerTeamMember?.integrations.slack?.isActive)
    .sort((teamA, teamB) => teamA.name.localeCompare(teamB.name))

export default getTeamsWithoutSlack
