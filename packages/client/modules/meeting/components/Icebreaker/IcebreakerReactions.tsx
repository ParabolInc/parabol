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
}

const IcebreakerReactions = ({meetingId, stageRef}: Props) => {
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
  return <ReactjiSection className='justify-center' reactjis={reactjis} onToggle={onToggle} />
}

export default IcebreakerReactions
