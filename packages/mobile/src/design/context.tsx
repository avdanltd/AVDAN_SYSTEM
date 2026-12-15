import { useMemo } from 'react'
import { Platform } from 'react-native'

import { useTheme } from '../theme/context'
import {
  designLayout,
  designThemes,
  type DesignMode,
  type DesignPalette,
} from './tokens'

export interface DesignValue {
  mode: DesignMode
  isDark: boolean
  t: DesignPalette
  android: boolean
  /** 44 on iOS, 48 on Android. */
  touch: number
  /** Primary action height: 51 on iOS, 52 on Android. */
  action: number
}

/**
 * Resolves the redesigned palette for the scheme the shared ThemeProvider has already chosen
 * (system or the saved Appearance preference), so the Appearance screen keeps working.
 */
export function useDesign(): DesignValue {
  const { scheme } = useTheme()
  return useMemo(() => {
    const android = Platform.OS === 'android'
    return {
      mode: scheme,
      isDark: scheme === 'dark',
      t: designThemes[scheme],
      android,
      touch: android ? designLayout.androidTouch : designLayout.iosTouch,
      action: android ? designLayout.androidAction : designLayout.iosAction,
    }
  }, [scheme])
}
