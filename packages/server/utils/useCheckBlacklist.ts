import type {Plugin} from 'graphql-yoga'
import type {ServerContext} from '../yoga'
import removeRevokedAccess from './removeRevokedAccess'

const removeRevokedContextAccess = async ({
  args: {contextValue}
}: {
  args: {contextValue: ServerContext}
}) => {
  const {authToken, socketId} = contextValue
  if (!authToken?.sub || !authToken?.iat) return
  contextValue.authToken = await removeRevokedAccess(authToken, !!socketId)
}

// a subscription starts through onSubscribe and never reaches onExecute
export const useCheckBlacklist = (): Plugin<ServerContext> => ({
  onExecute: removeRevokedContextAccess,
  onSubscribe: removeRevokedContextAccess
})
