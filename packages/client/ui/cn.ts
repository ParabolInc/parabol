import {type ClassValue, clsx} from 'clsx'
import {extendTailwindMerge} from 'tailwind-merge'

export type {ClassValue} from 'clsx'

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      z: [
        {
          z: [
            'bottom-bar',
            'dialog',
            'fab',
            'menu',
            'sidebar',
            'side-sheet',
            'snackbar',
            'reflection-in-flight',
            'reflection-in-flight-local',
            'reflection-in-flight-spotlight',
            'tooltip'
          ]
        }
      ]
    }
  }
})

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
