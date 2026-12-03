import {useCallback, useRef, useState} from 'react'
import {fetchQuery} from 'relay-runtime'
import idleMeetingsRouteQuery from '~/__generated__/IdleMeetingsRouteQuery.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'

const useIdleReread = () => {
  const atmosphere = useAtmosphere()
  const [isRereading, setIsRereading] = useState(false)
  const rereadCountRef = useRef(0)
  const reread = useCallback(() => {
    setIsRereading(true)
    const rereadId = ++rereadCountRef.current
    fetchQuery(atmosphere, idleMeetingsRouteQuery, {}, {fetchPolicy: 'network-only'})
      .toPromise()
      .catch(() => {})
      .finally(() => {
        if (rereadId === rereadCountRef.current) setIsRereading(false)
      })
  }, [atmosphere])
  return {isRereading, reread}
}

export default useIdleReread
