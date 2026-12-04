import graphql from 'babel-plugin-relay/macro'
import {createSubscription} from './createSubscription'

const subscription = graphql`
  subscription SupportSubscription {
    supportSubscription {
      fieldName
      CreateSupportThreadPayload {
        thread {
          id
        }
      }
      AddSupportMessagePayload {
        thread {
          id
        }
      }
      SetSupportThreadStatusPayload {
        thread {
          id
        }
      }
      AddSupportThreadMemberPayload {
        thread {
          id
        }
      }
    }
  }
`

export default createSubscription(subscription, {}, {})
