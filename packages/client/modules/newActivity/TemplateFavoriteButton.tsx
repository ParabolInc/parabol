import useAtmosphere from '../../hooks/useAtmosphere'
import useMutationProps from '../../hooks/useMutationProps'
import ToggleFavoriteTemplateMutation from '../../mutations/ToggleFavoriteTemplateMutation'
import {cn} from '../../ui/cn'
import {Favorite, FavoriteBorder} from '../../ui/icons'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'

interface Props {
  templateId: string
  templateName: string
  isFavorite: boolean
  className?: string
}

const TemplateFavoriteButton = ({templateId, templateName, isFavorite, className}: Props) => {
  const atmosphere = useAtmosphere()
  const {onError, onCompleted, submitting, submitMutation} = useMutationProps()
  const toggleFavorite = () => {
    if (submitting) return
    submitMutation()
    ToggleFavoriteTemplateMutation(atmosphere, {templateId}, {onError, onCompleted})
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type='button'
          aria-label={`Favorite ${templateName}`}
          aria-pressed={isFavorite}
          onClick={toggleFavorite}
          className={cn(
            'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 hover:bg-surface-hover',
            isFavorite ? 'text-rose-500' : 'text-fg-secondary',
            className
          )}
        >
          {isFavorite ? <Favorite className='text-xl' /> : <FavoriteBorder className='text-xl' />}
        </button>
      </TooltipTrigger>
      <TooltipContent>{isFavorite ? 'Remove from favorites' : 'Add to favorites'}</TooltipContent>
    </Tooltip>
  )
}

export default TemplateFavoriteButton
