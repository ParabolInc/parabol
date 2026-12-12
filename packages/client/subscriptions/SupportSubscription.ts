import graphql from 'babel-plugin-relay/macro'
import type {SupportSubscription$data} from '../__generated__/SupportSubscription.graphql'
import putSupportThreadInOpenInbox from '../mutations/handlers/putSupportThreadInOpenInbox'
import type {SharedUpdater} from '../types/relayMutations'
import {createSubscription} from './createSubscription'

const subscription = graphql`
  subscription SupportSubscription {
    supportSubscription {
      fieldName
      CreateSupportThreadPayload {
        ...useCreateSupportThreadMutation_staffInbox @relay(mask: false)
      }
      AddSupportMessagePayload {
        ...useAddSupportMessageMutation_staffInbox @relay(mask: false)
      }
      UpdateSupportMessagePayload {
        thread {
          id
        }
        message {
          id
        }
      }
      SetSupportThreadStatusPayload {
        ...useSetSupportThreadStatusMutation_staffInbox @relay(mask: false)
      }
      AddSupportThreadMemberPayload {
        ...useAddSupportThreadMemberMutation_staffInbox @relay(mask: false)
      }
      SetSupportTypingPayload {
        thread {
          id
          typingAuthors {
            name
          }
        }
      }
    }
  }
`

type SupportEvents = SupportSubscription$data['supportSubscription']

const putEventThreadInOpenInbox: SharedUpdater<
  | SupportEvents['CreateSupportThreadPayload']
  | SupportEvents['AddSupportMessagePayload']
  | SupportEvents['SetSupportThreadStatusPayload']
> = (payload, {store}) => {
  putSupportThreadInOpenInbox(payload.getLinkedRecord('thread'), store)
}

const updateHandlers = {
  CreateSupportThreadPayload: putEventThreadInOpenInbox,
  AddSupportMessagePayload: putEventThreadInOpenInbox,
  SetSupportThreadStatusPayload: putEventThreadInOpenInbox
} as const

export default createSubscription(subscription, {}, updateHandlers)
