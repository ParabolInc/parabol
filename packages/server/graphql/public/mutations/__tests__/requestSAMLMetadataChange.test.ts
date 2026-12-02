import type {GraphQLResolveInfo} from 'graphql'
import {getSSOMetadataFromURL} from '../../../../utils/getSSOMetadataFromURL'
import {Logger} from '../../../../utils/Logger'
import type {GQLContext} from '../../../graphql'
import requestSAMLMetadataChange from '../requestSAMLMetadataChange'

jest.mock('../../../../utils/getSSOMetadataFromURL', () => ({getSSOMetadataFromURL: jest.fn()}))

const info = {} as GraphQLResolveInfo
const resolve = requestSAMLMetadataChange
if (typeof resolve !== 'function') throw new Error('resolver must be a function')

test.each([
  ['a web page', '<!doctype html><html><body>Sign in</body></html>'],
  ['text before XML', `${'Text before the metadata. '.repeat(20)}<EntityDescriptor/>`]
])(
  'a metadata URL that returns %s gets a fixed error, and only logs a short reason',
  async (_description, file) => {
    const warn = jest.spyOn(Logger, 'warn').mockImplementation(() => {})
    jest.mocked(getSSOMetadataFromURL).mockResolvedValue(file)
    const context = {authToken: {sub: 'orgAdminId'}} as unknown as GQLContext
    const args = {samlId: 'acme', metadataURL: 'https://idp.example.com/metadata'}
    await expect(resolve({}, args, context, info)).rejects.toMatchObject({
      message: 'Invalid metadata. It could not be read',
      extensions: {code: 'BAD_USER_INPUT'}
    })
    expect(warn).toHaveBeenCalledWith('Could not read SAML metadata', {
      extras: {samlId: 'acme', reason: expect.stringMatching(/^ParseError.{1,190}$/)}
    })
  }
)
