import {useState} from 'react'
import {Threshold} from '../../../../types/constEnums'
import {Button} from '../../../../ui/Button/Button'
import {AutoAwesome} from '../../../../ui/icons'
import type {CheckInTurn} from './CheckInTurn'
import type {IcebreakerAIAccess} from './IcebreakerAIAccess'
import IcebreakerSwapConfirm from './IcebreakerSwapConfirm'
import IcebreakerUpgradeDialog from './IcebreakerUpgradeDialog'

const describeAIMeetingsLeft = (meetingsLeft: number | null) => {
  if (meetingsLeft === null || meetingsLeft <= 0) return null
  if (meetingsLeft === 1) return 'Last AI meeting on Starter'
  return `${meetingsLeft} of ${Threshold.MAX_QUAL_AI_MEETINGS} AI meetings left on Starter`
}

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
  const note = describeAIMeetingsLeft(starterAIMeetingsLeft)
  return (
    <div className='flex flex-col items-end gap-0.5 sm:ml-auto'>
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
      {note && <span className='text-fg-muted text-xs'>{note}</span>}
      <IcebreakerUpgradeDialog
        isOpen={isUpgradeOpen}
        orgId={orgId}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </div>
  )
}

export default IcebreakerGenerateButton
