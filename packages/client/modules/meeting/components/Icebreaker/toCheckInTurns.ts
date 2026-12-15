import type {Icebreaker_meeting$data} from '../../../../__generated__/Icebreaker_meeting.graphql'
import type {CheckInTurn} from './CheckInTurn'

type CheckInStages = NonNullable<Icebreaker_meeting$data['phases'][number]['stages']>

const toCheckInTurns = (stages: CheckInStages): CheckInTurn[] =>
  stages.map(({id, isComplete, hasResponse, response, teamMember: {user}}) => ({
    stageId: id,
    userId: user.id,
    preferredName: user.preferredName,
    picture: user.picture,
    isComplete,
    hasResponse: hasResponse ?? false,
    responseText: response?.text ?? null,
    spectrumPosition: response?.spectrumPosition ?? null,
    spectrumStartLabel: response?.spectrumStartLabel ?? null,
    spectrumEndLabel: response?.spectrumEndLabel ?? null,
    gif: response?.gif
      ? {
          url: response.gif.url,
          search: response.gif.search,
          width: response.gif.width ?? null,
          height: response.gif.height ?? null
        }
      : null
  }))

export default toCheckInTurns
