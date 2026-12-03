import type {Plugin} from 'graphql-yoga'
import type {ServerContext} from '../yoga'
import checkBlacklistJWT from './checkBlacklistJWT'

const removeBlacklistedToken = async ({
  args: {contextValue}
}: {
  args: {contextValue: ServerContext}
}) => {
  const {authToken, socketId} = contextValue
  if (!authToken?.sub || !authToken?.iat) return
  const isBlacklisted = await checkBlacklistJWT(authToken, !!socketId)
  if (isBlacklisted) {
    contextValue.authToken = null
  }
}

// a subscription starts through onSubscribe and never reaches onExecute
export const useCheckBlacklist = (): Plugin<ServerContext> => ({
  onExecute: removeBlacklistedToken,
  onSubscribe: removeBlacklistedToken
})
