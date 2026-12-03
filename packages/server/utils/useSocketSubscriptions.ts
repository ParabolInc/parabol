import {GraphQLError} from 'graphql'
import type {Plugin} from 'graphql-yoga'
import type {ServerContext} from '../yoga'

// Yoga can also stream a subscription over HTTP, where nothing restarts or ends it when its viewer's access changes
export const useSocketSubscriptions: Plugin<ServerContext> = {
  onSubscribe({args, setResultAndStopExecution}) {
    if (args.contextValue.socketId) return
    setResultAndStopExecution({
      errors: [
        new GraphQLError('Subscriptions are only available over a websocket', {
          extensions: {code: 'BAD_USER_INPUT'}
        })
      ]
    })
  }
}
