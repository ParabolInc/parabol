import type {TaskServiceEnum} from '../types/TaskIntegration'

/** The chat tools a team's meetings post to */
export type NotifierService = 'slack' | 'mattermost' | 'msTeams'

export interface IntegrationMeta {
  service: Exclude<TaskServiceEnum, 'PARABOL'> | 'gcal' | NotifierService
  title: string
  description: string
}
