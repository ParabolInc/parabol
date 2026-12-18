import {rule} from 'graphql-shield'
import {getResolverDotPath, type ResolverDotPath} from './getResolverDotPath'

export const isEqual = <T>(dotPath: ResolverDotPath<T>, value: string) =>
  rule(`isEqual-${dotPath}-${value}`, {cache: 'strict'})((source, args) => {
    return getResolverDotPath(dotPath, source, args) === value
  })
