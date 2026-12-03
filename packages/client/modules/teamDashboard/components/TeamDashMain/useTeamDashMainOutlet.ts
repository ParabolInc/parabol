import {createContext, useContext} from 'react'
import type {TeamDashMainQuery} from '../../../../__generated__/TeamDashMainQuery.graphql'

interface TeamDashMainOutlet {
  team: NonNullable<TeamDashMainQuery['response']['viewer']['team']>
}

export const TeamDashMainOutletContext = createContext<TeamDashMainOutlet | null>(null)

const useTeamDashMainOutlet = () => {
  const outlet = useContext(TeamDashMainOutletContext)
  if (!outlet) throw new Error('useTeamDashMainOutlet must be used under the team dashboard route')
  return outlet
}

export default useTeamDashMainOutlet
