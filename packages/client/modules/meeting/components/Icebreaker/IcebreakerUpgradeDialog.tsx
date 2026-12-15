import {useNavigate} from '@tanstack/react-router'
import {Button} from '../../../../ui/Button/Button'
import {Dialog} from '../../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../../ui/Dialog/DialogContent'
import {DialogDescription} from '../../../../ui/Dialog/DialogDescription'
import {DialogTitle} from '../../../../ui/Dialog/DialogTitle'

interface Props {
  isOpen: boolean
  orgId: string
  onClose: () => void
}

const IcebreakerUpgradeDialog = ({isOpen, orgId, onClose}: Props) => {
  const navigate = useNavigate()
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent className='md:max-w-md'>
        <DialogTitle>Upgrade to keep generating questions</DialogTitle>
        <DialogDescription>
          Your team has used the 3 AI meetings that come with the Starter plan. Upgrade to the Team
          plan to keep generating questions, along with AI summaries and grouping in your retros.
        </DialogDescription>
        <p className='m-0 mt-3 text-fg-secondary text-sm'>
          You can still deal a new Picture, Spectrum or Question card from the deck.
        </p>
        <DialogActions>
          <Button variant='outline' size='md' onClick={onClose}>
            Upgrade later
          </Button>
          <Button
            variant='primary'
            size='md'
            onClick={() => navigate({to: '/me/organizations/$orgId/billing', params: {orgId}})}
          >
            Upgrade now
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default IcebreakerUpgradeDialog
