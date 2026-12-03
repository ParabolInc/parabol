import {useEffect, useRef} from 'react'
import {hasStoredThemePreference, isThemePreference} from '../utils/themePreference'
import {useThemePreference} from './ThemeProvider'

interface Props {
  theme: string
}

const ThemeSync = (props: Props) => {
  const {theme} = props
  const {preference, setPreference} = useThemePreference()
  const preferenceRef = useRef(preference)
  preferenceRef.current = preference

  useEffect(() => {
    if (!isThemePreference(theme)) return
    // storing even the default lets the dashboard draw this device's next page before its shell
    if (theme !== preferenceRef.current || !hasStoredThemePreference()) setPreference(theme)
  }, [theme, setPreference])

  return null
}

export default ThemeSync
