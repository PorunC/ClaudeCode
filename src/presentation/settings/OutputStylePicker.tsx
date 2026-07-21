import * as React from 'react'
import { useCallback, useEffect, useState } from 'react'
import type { LoadOutputStyleCatalog } from '../../application/outputStyles/loadOutputStyleCatalog.js'
import { Box, Text } from '../../ink.js'
import type { OutputStyle } from '../../utils/config.js'
import type { OptionWithDescription } from '../../components/CustomSelect/select.js'
import { Select } from '../../components/CustomSelect/select.js'
import { Dialog } from '../../components/design-system/Dialog.js'

const DEFAULT_OUTPUT_STYLE_LABEL = 'Default'
const DEFAULT_OUTPUT_STYLE_DESCRIPTION =
  'Claude completes coding tasks efficiently and provides concise responses'

export type OutputStyleCatalog = Readonly<
  Record<
    string,
    | Readonly<{
        name: string
        description: string
      }>
    | null
  >
>

export function mapOutputStyleCatalogToOptions(
  styles: OutputStyleCatalog,
): OptionWithDescription[] {
  return Object.entries(styles).map(([style, config]) => ({
    label: config?.name ?? DEFAULT_OUTPUT_STYLE_LABEL,
    value: style,
    description: config?.description ?? DEFAULT_OUTPUT_STYLE_DESCRIPTION,
  }))
}

export type OutputStylePickerProps = {
  initialStyle: OutputStyle
  onComplete: (style: OutputStyle) => void
  onCancel: () => void
  isStandaloneCommand?: boolean
  loadCatalog: LoadOutputStyleCatalog<OutputStyleCatalog>
}

/** Render output style discovery and selection using an injected catalog loader. */
export function OutputStylePicker({
  initialStyle,
  onComplete,
  onCancel,
  isStandaloneCommand,
  loadCatalog,
}: OutputStylePickerProps): React.ReactNode {
  const [styleOptions, setStyleOptions] = useState<
    OptionWithDescription[]
  >([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    void loadCatalog().then(allStyles => {
      setStyleOptions(mapOutputStyleCatalogToOptions(allStyles))
      setIsLoading(false)
    })
  }, [loadCatalog])

  const handleStyleSelect = useCallback(
    (style: string) => {
      onComplete(style as OutputStyle)
    },
    [onComplete],
  )

  return (
    <Dialog
      title="Preferred output style"
      onCancel={onCancel}
      hideInputGuide={!isStandaloneCommand}
      hideBorder={!isStandaloneCommand}
    >
      <Box flexDirection="column" gap={1}>
        <Box marginTop={1}>
          <Text dimColor>
            This changes how Claude Code communicates with you
          </Text>
        </Box>
        {isLoading ? (
          <Text dimColor>Loading output styles…</Text>
        ) : (
          <Select
            options={styleOptions}
            onChange={handleStyleSelect}
            visibleOptionCount={10}
            defaultValue={initialStyle}
          />
        )}
      </Box>
    </Dialog>
  )
}
