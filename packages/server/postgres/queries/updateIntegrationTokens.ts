import getKysely from '../getKysely'

export interface IntegrationTokens {
  accessToken: string
  refreshToken: string | null
  scopes: string | null
  expiresAt: Date | null
}

const updateIntegrationTokens = async (integrationId: number, tokens: IntegrationTokens) => {
  return getKysely()
    .updateTable('Integration')
    .set(tokens)
    .where('id', '=', integrationId)
    .execute()
}

export default updateIntegrationTokens
