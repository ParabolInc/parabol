import {useMemo} from 'react'
import type {IdleMeetings_viewer$data} from '~/__generated__/IdleMeetings_viewer.graphql'
import getDefaultIdlePicks from './getDefaultIdlePicks'
import getIdleMeetings from './getIdleMeetings'
import groupIdleMeetingsByAge from './groupIdleMeetingsByAge'

const useIdleMeetings = (teams: IdleMeetings_viewer$data['teams']) => {
  const idleMeetings = useMemo(() => getIdleMeetings(teams, Date.now()), [teams])
  const defaultPicks = useMemo(() => getDefaultIdlePicks(idleMeetings), [idleMeetings])
  const groups = useMemo(() => groupIdleMeetingsByAge(idleMeetings), [idleMeetings])
  const orderedIdleMeetings = useMemo(() => groups.flatMap(({meetings}) => meetings), [groups])
  const idleMeetingIds = useMemo(() => idleMeetings.map(({id}) => id), [idleMeetings])
  const needsLookMeetingTypes = useMemo(
    () =>
      idleMeetings
        .filter(({id}) => defaultPicks.needsLookIds.has(id))
        .map(({meetingType}) => meetingType),
    [idleMeetings, defaultPicks]
  )
  return {
    idleMeetings,
    orderedIdleMeetings,
    idleMeetingIds,
    defaultPicks,
    groups,
    needsLookMeetingTypes
  }
}

export default useIdleMeetings
