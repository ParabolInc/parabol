interface TeamMember {
  userId: string
  isLead: boolean
  isOrgAdmin: boolean
}

// who can reveal a check's results, its facilitator first. Anyone stuck waiting on the facilitator can
// turn to the org's admins and whoever scheduled the series, but only those on the team, since nobody
// else can open the check. A facilitator who leaves the team hands over only to someone who has joined
// the check, so when that leaves nobody here, the lead takes over
export const getTeamHealthRevealers = <T extends TeamMember>(
  teamMembers: ReadonlyArray<T>,
  facilitatorUserId: string,
  seriesOwnerUserId: string | null | undefined
) => {
  const isFacilitator = ({userId}: T) => userId === facilitatorUserId
  const revealers = teamMembers
    .filter(
      (teamMember) =>
        isFacilitator(teamMember) ||
        teamMember.isOrgAdmin ||
        teamMember.userId === seriesOwnerUserId
    )
    .sort((a, b) => Number(isFacilitator(b)) - Number(isFacilitator(a)))
  return revealers.length > 0 ? revealers : teamMembers.filter(({isLead}) => isLead)
}
