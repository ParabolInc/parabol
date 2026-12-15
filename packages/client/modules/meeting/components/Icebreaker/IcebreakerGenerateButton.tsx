import {useState} from 'react'
import {Button} from '../../../../ui/Button/Button'
import {AutoAwesome} from '../../../../ui/icons'
import type {CheckInTurn} from './CheckInTurn'
import type {IcebreakerAIAccess} from './IcebreakerAIAccess'
import IcebreakerSwapConfirm from './IcebreakerSwapConfirm'
import IcebreakerUpgradeDialog from './IcebreakerUpgradeDialog'

interface Props {
  aiAccess: IcebreakerAIAccess
  answeredTurns: CheckInTurn[]
  firstTurn: CheckInTurn
  viewerId: string
  isGenerating: boolean
  onGenerate: (onUpgradeRequired: () => void) => void
}

const IcebreakerGenerateButton = (props: Props) => {
  const {aiAccess, answeredTurns, firstTurn, viewerId, isGenerating, onGenerate} = props
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false)
  const {orgId, starterAIMeetingsLeft} = aiAccess
  const isOutOfAIMeetings = starterAIMeetingsLeft === 0
  const openUpgrade = () => setIsUpgradeOpen(true)
  const generate = () => onGenerate(openUpgrade)
  const needsConfirm = answeredTurns.length > 0 && !isOutOfAIMeetings
  const generateButton = (
    <Button
      variant='flat'
      size='sm'
      disabled={isGenerating}
      onClick={isOutOfAIMeetings ? openUpgrade : needsConfirm ? undefined : generate}
      className='gap-1 text-accent'
    >
      <AutoAwesome className='text-sm' />
      {isGenerating ? 'Writing a question…' : 'Generate new question'}
    </Button>
  )
  return (
    <div className='sm:ml-auto'>
      {needsConfirm ? (
        <IcebreakerSwapConfirm
          kind='question'
          answeredTurns={answeredTurns}
          firstTurn={firstTurn}
          viewerId={viewerId}
          onConfirm={generate}
        >
          {generateButton}
        </IcebreakerSwapConfirm>
      ) : (
        generateButton
      )}
      <IcebreakerUpgradeDialog
        isOpen={isUpgradeOpen}
        orgId={orgId}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </div>
  )
}

export default IcebreakerGenerateButton
