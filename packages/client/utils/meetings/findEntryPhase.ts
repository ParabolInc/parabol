import getMeetingPathParams from './getMeetingPathParams'

interface Phase {
  phaseType: string
  stages: ReadonlyArray<{id: string}>
}

// The phase a meeting opens on: the one the URL names, or the facilitator's when it names none
const findEntryPhase = <TPhase extends Phase>(
  phases: ReadonlyArray<TPhase>,
  facilitatorStageId: string,
  pathname: string
) => {
  const {phaseType} = getMeetingPathParams(pathname)
  return phaseType
    ? phases.find((phase) => phase.phaseType === phaseType)
    : phases.find(({stages}) => stages.some(({id}) => id === facilitatorStageId))
}

export default findEntryPhase
