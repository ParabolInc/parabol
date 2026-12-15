import {useState} from 'react'
import {useDebouncedSearch} from '../../../../hooks/useDebouncedSearch'
import useUpdateCheckInResponseMutation from '../../../../mutations/useUpdateCheckInResponseMutation'
import {Button} from '../../../../ui/Button/Button'
import type {CheckInTurnGif} from './CheckInTurn'
import IcebreakerGif from './IcebreakerGif'
import type {PickedGif} from './IcebreakerGifResults'
import IcebreakerGifResultsRoot from './IcebreakerGifResultsRoot'

const MIN_SEARCH_LENGTH = 3

interface Props {
  meetingId: string
  savedGif: CheckInTurnGif | null
  size: 'stage' | 'panel'
}

const IcebreakerGifPicker = ({meetingId, savedGif, size}: Props) => {
  const [updateResponse] = useUpdateCheckInResponseMutation()
  const [searchWords, setSearchWords] = useState('')
  const {debouncedSearch: debouncedWords} = useDebouncedSearch(searchWords.trim(), 500)
  const [pickedGif, setPickedGif] = useState(savedGif)
  const [isSearching, setIsSearching] = useState(!savedGif)
  const pick = (gif: PickedGif) => {
    const pickedWithSearch = {...gif, search: debouncedWords}
    setPickedGif(pickedWithSearch)
    setIsSearching(false)
    updateResponse({variables: {meetingId, response: {gif: pickedWithSearch}}})
  }
  if (pickedGif && !isSearching) {
    return (
      <div className='flex flex-col items-center gap-2'>
        <IcebreakerGif gif={pickedGif} size={size} />
        <Button variant='outline' size='sm' onClick={() => setIsSearching(true)}>
          Find another
        </Button>
      </div>
    )
  }
  return (
    <div className='flex w-full flex-col gap-2'>
      <label className='flex flex-col gap-1 text-fg-secondary text-xs'>
        Search in your own words
        <input
          value={searchWords}
          maxLength={100}
          placeholder='Search Klipy'
          onChange={(e) => setSearchWords(e.target.value)}
          className='h-9 rounded-md border border-hairline-field bg-surface-input px-3 text-base text-fg-primary outline-hidden focus:border-accent sm:text-sm'
        />
      </label>
      {debouncedWords.length >= MIN_SEARCH_LENGTH && (
        <IcebreakerGifResultsRoot searchWords={debouncedWords} onPick={pick} />
      )}
    </div>
  )
}

export default IcebreakerGifPicker
