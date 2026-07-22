import {
  listPluginMarkdownNames,
  listPluginSkillNames,
  readRawMarketplacePluginEntry,
} from '../infrastructure/plugins/pluginComponentCatalog.js'

/** Compose plugin component discovery for presentation consumers. */
export const pluginComponentRuntime = {
  listPluginMarkdownNames,
  listPluginSkillNames,
  readRawMarketplacePluginEntry,
}
