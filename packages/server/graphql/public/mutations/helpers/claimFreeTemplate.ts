import {GraphQLError} from 'graphql'
import getKysely from '../../../../postgres/getKysely'
import type {Organization} from '../../../../postgres/types'
import {USER_DETAIL_DEFAULTS, type UserDetailColumn} from '../../../../utils/getUserDetail'
import {getFeatureTier} from '../../../types/helpers/getFeatureTier'

type FreeTemplatesColumn = Exclude<UserDetailColumn, 'bytesUploaded'>

// Await this before inserting the template: the write is the check, so parallel requests can't all pass it
const claimFreeTemplate = async (
  userId: string,
  column: FreeTemplatesColumn,
  organization: Organization
) => {
  const claimedUserDetail = await getKysely()
    .insertInto('UserDetail')
    .values({id: userId, [column]: USER_DETAIL_DEFAULTS[column] - 1})
    .onConflict((oc) =>
      oc
        .column('id')
        .doUpdateSet((eb) => ({[column]: eb(`UserDetail.${column}`, '-', 1)}))
        .where(`UserDetail.${column}`, '>', 0)
    )
    .returning('id')
    .executeTakeFirst()
  if (!claimedUserDetail && getFeatureTier(organization) === 'starter') {
    throw new GraphQLError('You have reached the limit of free custom templates.', {
      extensions: {code: 'UPGRADE_REQUIRED'}
    })
  }
}

export default claimFreeTemplate
