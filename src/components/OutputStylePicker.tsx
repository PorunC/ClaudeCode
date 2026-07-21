import * as React from 'react'
import { loadOutputStyleCatalog } from '../bootstrap/outputStyleCatalog.js'
import {
  OutputStylePicker as OutputStylePickerPresentation,
  type OutputStylePickerProps as OutputStylePickerPresentationProps,
} from '../presentation/settings/OutputStylePicker.js'

export type OutputStylePickerProps = Omit<
  OutputStylePickerPresentationProps,
  'loadCatalog'
>

/** Compatibility facade for callers using the former component entrypoint. */
export function OutputStylePicker(
  props: OutputStylePickerProps,
): React.ReactNode {
  return (
    <OutputStylePickerPresentation
      {...props}
      loadCatalog={loadOutputStyleCatalog}
    />
  )
}
