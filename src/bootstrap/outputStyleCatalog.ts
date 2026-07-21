import { createLoadOutputStyleCatalogUseCase } from '../application/outputStyles/loadOutputStyleCatalog.js'
import {
  getAllOutputStyles,
  OUTPUT_STYLE_CONFIG,
} from '../constants/outputStyles.js'
import { getCwd } from '../utils/cwd.js'

/** Bind output style discovery to the production workspace and catalog. */
export const loadOutputStyleCatalog =
  createLoadOutputStyleCatalogUseCase({
    getWorkingDirectory: getCwd,
    loadForDirectory: getAllOutputStyles,
    builtInCatalog: OUTPUT_STYLE_CONFIG,
  })
