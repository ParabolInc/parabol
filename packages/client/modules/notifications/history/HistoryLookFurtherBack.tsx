import InboxTextButton from '../InboxTextButton'

interface Props {
  onLookFurtherBack: () => void
}

const HistoryLookFurtherBack = ({onLookFurtherBack}: Props) => (
  <div className='flex justify-center px-4 py-3'>
    <InboxTextButton onClick={onLookFurtherBack}>Look further back</InboxTextButton>
  </div>
)

export default HistoryLookFurtherBack
