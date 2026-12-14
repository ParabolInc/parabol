import graphql from 'babel-plugin-relay/macro'
import {useMutation} from 'react-relay'
import type {useUpdateSupportMessageMutation as TUpdateSupportMessageMutation} from '../__generated__/useUpdateSupportMessageMutation.graphql'

graphql`
  fragment useUpdateSupportMessageMutation_staffInbox on UpdateSupportMessagePayload {
    thread {
      id
      subject
      ...SupportInboxRow_thread
    }
    message {
      id
      editedAt
      ...SupportMessageRow_message
      ...SupportInternalNoteRow_message
    }
  }
`

graphql`
  fragment useUpdateSupportMessageMutation_notification on UpdateSupportMessagePayload {
    thread {
      id
      subject
      lastMessage {
        id
        plaintextContent
      }
      ...SupportThreadListRow_thread
      ...SupportThreadRow_thread
    }
    message {
      id
      editedAt
      ...SupportMessageRow_message
      ...SupportInternalNoteRow_message
    }
  }
`

const mutation = graphql`
  mutation useUpdateSupportMessageMutation($messageId: ID!, $content: String!) {
    updateSupportMessage(messageId: $messageId, content: $content) {
      ...useUpdateSupportMessageMutation_staffInbox @relay(mask: false)
      ...useUpdateSupportMessageMutation_notification @relay(mask: false)
    }
  }
`

const useUpdateSupportMessageMutation = () => {
  const [execute, submitting] = useMutation<TUpdateSupportMessageMutation>(mutation)
  return [execute, submitting] as const
}

export default useUpdateSupportMessageMutation
