import InboxTextButton from '../InboxTextButton'

interface Props {
  isBusy: boolean
  onLookFurtherBack: () => void
}

const HistoryLookFurtherBack = ({isBusy, onLookFurtherBack}: Props) => (
  <div className='flex justify-center px-4 py-3'>
    <InboxTextButton
      aria-disabled={isBusy || undefined}
      onClick={isBusy ? undefined : onLookFurtherBack}
    >
      Look further back
    </InboxTextButton>
  </div>
)

export default HistoryLookFurtherBack
