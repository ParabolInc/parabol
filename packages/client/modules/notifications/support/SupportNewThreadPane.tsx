import {useNavigate, useRouter} from '@tanstack/react-router'
import {useState} from 'react'
import type {SupportStartOrg} from '../../../hooks/useSupportStartOrgs'
import useCreateSupportThreadMutation from '../../../mutations/useCreateSupportThreadMutation'
import type {CommentAttachmentsConfig} from '../../../tiptap/extensions/attachments/getCommentAttachmentExtensions'
import type {HeldSupportSend} from '../../support/holdSupportSend'
import SupportComposer from '../../support/SupportComposer'
import getSelectionSearch from '../getSelectionSearch'
import getSelectedSupportThreadId from './getSelectedSupportThreadId'
import NEW_SUPPORT_THREAD_ID from './NEW_SUPPORT_THREAD_ID'
import SupportNewThreadIntro from './SupportNewThreadIntro'
import SupportNewThreadOrgSelect from './SupportNewThreadOrgSelect'
import SupportPaneFoot from './SupportPaneFoot'
import SupportPaneHeader from './SupportPaneHeader'
import SupportThreadSeeLine from './SupportThreadSeeLine'

interface Props {
  startOrgs: SupportStartOrg[]
  viewerId: string
  highestTier: CommentAttachmentsConfig['highestTier']
}

const SupportNewThreadPane = ({startOrgs, viewerId, highestTier}: Props) => {
  const [pickedOrgId, setPickedOrgId] = useState<string | null>(null)
  const [isSendWaiting, setIsSendWaiting] = useState(false)
  const navigate = useNavigate()
  const router = useRouter()
  const [createThread, isSubmitting] = useCreateSupportThreadMutation()
  const selectedOrg = startOrgs.find(({id}) => id === pickedOrgId) ?? startOrgs[0]
  if (!selectedOrg) return null
  const orgId = selectedOrg.id
  const send: HeldSupportSend = (content, onSettled) => {
    createThread(
      {variables: {orgId, content}},
      {
        onSuccess: (threadId) => {
          if (!onSettled(true)) return
          const selectedThreadId = getSelectedSupportThreadId(router.state.location.searchStr)
          if (selectedThreadId !== NEW_SUPPORT_THREAD_ID) return
          navigate({
            to: '/notifications',
            search: (prev) => ({
              ...prev,
              ...getSelectionSearch({kind: 'supportThread', id: threadId})
            }),
            replace: true
          })
        },
        onFailure: () => onSettled(false)
      }
    )
  }
  return (
    <>
      <SupportPaneHeader
        title='New conversation'
        subtitle='Parabol Support usually replies in under 24 hours'
      />
      <SupportThreadSeeLine orgName={selectedOrg.name} />
      <SupportNewThreadIntro />
      <SupportPaneFoot>
        {startOrgs.length > 1 && (
          <SupportNewThreadOrgSelect
            startOrgs={startOrgs}
            orgId={orgId}
            onChange={setPickedOrgId}
            disabled={isSendWaiting}
          />
        )}
        <SupportComposer
          placeholder='What can we help with?'
          isSubmitting={isSubmitting}
          sendInPlace={send}
          onSendWaitingChange={setIsSendWaiting}
          attachments={{assetScope: 'User', scopeKey: viewerId, highestTier, acceptsFiles: true}}
          showImageButton
        />
      </SupportPaneFoot>
    </>
  )
}

export default SupportNewThreadPane
