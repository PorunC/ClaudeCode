import * as React from 'react'
import type { LoadOutputStyleCatalog } from '../../application/outputStyles/loadOutputStyleCatalog.js'
import {
  SettingsPanel,
  type SettingsDefaultTab,
} from '../../components/Settings/SettingsPanel.js'
import type { OutputStyleCatalog } from '../settings/OutputStylePicker.js'
import type { LocalJSXCommandCall } from '../../types/command.js'

/** Construct a Settings command around its composed output-style loader. */
export function createSettingsCommandCall(
  defaultTab: SettingsDefaultTab,
  loadOutputStyleCatalog: LoadOutputStyleCatalog<OutputStyleCatalog>,
): LocalJSXCommandCall {
  return async (onDone, context) => (
    <SettingsPanel
      onClose={onDone}
      context={context}
      defaultTab={defaultTab}
      loadOutputStyleCatalog={loadOutputStyleCatalog}
    />
  )
}
