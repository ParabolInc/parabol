import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {IcebreakerReactions_stage$key} from '../../../../__generated__/IcebreakerReactions_stage.graphql'
import ReactjiSection from '../../../../components/ReflectionCard/ReactjiSection'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import useMutationProps from '../../../../hooks/useMutationProps'
import AddReactjiToReactableMutation from '../../../../mutations/AddReactjiToReactableMutation'
import ReactjiId from '../../../../shared/gqlIds/ReactjiId'

interface Props {
  meetingId: string
  stageRef: IcebreakerReactions_stage$key
  /** the speaker sees what others sent, but can't react to their own answer */
  isViewerSpeaking: boolean
}

const IcebreakerReactions = ({meetingId, stageRef, isViewerSpeaking}: Props) => {
  const stage = useFragment(
    graphql`
      fragment IcebreakerReactions_stage on CheckInStage {
        id
        reactjis {
          id
          isViewerReactji
          ...ReactjiSection_reactjis
        }
      }
    `,
    stageRef
  )
  const {id: stageId, reactjis} = stage
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitMutation, submitting} = useMutationProps()
  const onToggle = (emojiId: string) => {
    if (submitting) return
    const isRemove = reactjis.some(
      (reactji) => reactji.isViewerReactji && ReactjiId.split(reactji.id).name === emojiId
    )
    submitMutation()
    AddReactjiToReactableMutation(
      atmosphere,
      {
        reactableId: stageId,
        reactableType: 'CHECK_IN_STAGE',
        isRemove,
        reactji: emojiId,
        meetingId
      },
      {onCompleted, onError}
    )
  }
  if (isViewerSpeaking && reactjis.length === 0) return null
  return (
    <div className='border-hairline border-t pt-2'>
      <ReactjiSection reactjis={reactjis} onToggle={isViewerSpeaking ? undefined : onToggle} />
    </div>
  )
}

export default IcebreakerReactions
