import type {AddReactjiToReactablePayloadResolvers, ReactableEnum} from '../../public/resolverTypes'
import {getReactable} from '../mutations/addReactjiToReactable'

export type AddReactjiToReactablePayloadSource = {
  reactableId: string | number
  reactableType: ReactableEnum
  meetingId: string
}

const AddReactjiToReactablePayload: AddReactjiToReactablePayloadResolvers = {
  reactable: async ({reactableId, reactableType, meetingId}, _args: unknown, {dataLoader}) => {
    return getReactable(reactableId, reactableType, dataLoader, meetingId) as any
  }
}

export default AddReactjiToReactablePayload
