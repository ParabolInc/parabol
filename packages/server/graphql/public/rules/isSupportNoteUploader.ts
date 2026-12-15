import {GraphQLError} from 'graphql'
import {rule} from 'graphql-shield'
import type {RuleContext} from '../../graphql'

export const isSupportNoteUploader = rule('isSupportNoteUploader', {cache: 'contextual'})(
  (_source, _args, {authToken}: RuleContext) =>
    authToken?.rol === 'su'
      ? true
      : new GraphQLError('Only Parabol staff can attach files to internal notes', {
          extensions: {code: 'FORBIDDEN'}
        })
)
