import graphql from 'babel-plugin-relay/macro'
import type * as React from 'react'
import {type PropsWithChildren, useEffect, useRef, useState} from 'react'
import {useFragment} from 'react-relay'
import type {ActivityCard_template$key} from '../../__generated__/ActivityCard_template.graphql'
import type {MeetingTypeEnum} from '../../__generated__/MeetingSelectorQuery.graphql'
import useResolvedTheme from '../../hooks/useResolvedTheme'
import {cn} from '../../ui/cn'
import {Tooltip} from '../../ui/Tooltip/Tooltip'
import {TooltipContent} from '../../ui/Tooltip/TooltipContent'
import {TooltipTrigger} from '../../ui/Tooltip/TooltipTrigger'
import {ActivityLibraryCardDescription} from './ActivityLibraryCardDescription'
import {backgroundImgMap} from './backgroundImgMap'
import {CATEGORY_ID_TO_NAME, type CategoryID, MEETING_TYPE_TO_CATEGORY} from './Categories'

export interface CardTheme {
  primary: string
  secondary: string
  text: string
}

type ActivityCardImageProps = {
  className?: string
  backgroundClassName?: string
  illustrationClassName?: string
  src: string
  category: CategoryID
}

export const ActivityCardImage = (props: PropsWithChildren<ActivityCardImageProps>) => {
  const {className, backgroundClassName, illustrationClassName, src, category} = props
  const backgroundSrc = backgroundImgMap[category]
  const resolvedTheme = useResolvedTheme()
  const hasDarkSurface = category === 'teamHealth'
  const illustrationSrc = hasDarkSurface && resolvedTheme === 'dark' ? `${src}#dark` : src

  return (
    <div
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden',
        className
      )}
    >
      <img
        className={cn(
          'object-contain dark:brightness-[.94]',
          hasDarkSurface && 'dark:invisible',
          backgroundClassName
        )}
        src={backgroundSrc}
        alt=''
      />
      <img
        className={cn(
          'absolute top-0 left-0 h-full w-full object-contain p-10',
          !hasDarkSurface && 'dark:brightness-[.94]',
          illustrationClassName
        )}
        src={illustrationSrc}
        alt='Card Illustration'
      />
    </div>
  )
}

export interface ActivityCardProps {
  className?: string
  theme: CardTheme
  title?: string
  children?: React.ReactNode
  type?: MeetingTypeEnum
  templateRef?: ActivityCard_template$key
}

export const ActivityCard = (props: ActivityCardProps) => {
  const {className, theme, title, children, type, templateRef} = props
  const category = type && MEETING_TYPE_TO_CATEGORY[type]
  const [showTooltip, setShowTooltip] = useState(false)
  const hoverTimeout = useRef<NodeJS.Timeout | null>(null)

  const template = useFragment(
    graphql`
      fragment ActivityCard_template on MeetingTemplate {
        ...ActivityLibraryCardDescription_template
      }
    `,
    templateRef ?? null
  )

  const handleMouseEnter = () => {
    hoverTimeout.current = setTimeout(() => {
      setShowTooltip(true)
    }, 500)
  }

  const handleMouseLeave = () => {
    if (hoverTimeout.current) {
      clearTimeout(hoverTimeout.current)
    }
    setShowTooltip(false)
  }

  useEffect(() => {
    return () => {
      if (hoverTimeout.current) {
        clearTimeout(hoverTimeout.current)
      }
    }
  }, [])

  return (
    <div
      className='flex w-full flex-col rounded-xl p-2'
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className={cn(
          'relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg',
          theme.secondary,
          className
        )}
      >
        <div className='flex-1'>{children}</div>
        {template && (
          <Tooltip open={showTooltip}>
            <TooltipTrigger asChild>
              <div className='h-50 w-50 text-sky-500 hover:text-sky-700' />
            </TooltipTrigger>
            <TooltipContent
              side='bottom'
              align='center'
              sideOffset={20}
              className='max-w-md whitespace-normal rounded-md p-4 text-left font-normal text-sm shadow-lg hover:cursor-pointer sm:max-w-sm'
            >
              <div className='mb-2 text-left font-semibold text-lg'>{title}</div>
              <ActivityLibraryCardDescription templateRef={template} />
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      {title && category && (
        <div className='mt-2 px-2 pb-2'>
          <div className='truncate pb-1 text-fg-primary text-lg leading-5'>{title}</div>
          <div className={cn('font-semibold italic', `${theme.text}`)}>
            {CATEGORY_ID_TO_NAME[category]}
          </div>
        </div>
      )}
    </div>
  )
}
