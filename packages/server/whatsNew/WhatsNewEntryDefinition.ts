import type {FeatureFlagName} from '../utils/featureFlags'

export interface WhatsNewEntryDefinition {
  id: string
  title: string
  body: string[]
  image: {src: string; alt: string}
  thumbnail?: {src: string}
  media?: {url: string; label: string}
  action: {label: string; path: `/${string}`}
  writtenAt: Date
  expiresInDays: number
  needs?: FeatureFlagName
}
