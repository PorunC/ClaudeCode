// Compatibility facade for the historical plugin cache utility path.
export {
  cleanupOrphanedPluginVersionsInBackground,
  clearAllCaches,
  clearAllPluginCaches,
} from '../../bootstrap/pluginCaches.js'
export { markPluginVersionOrphaned } from '../../infrastructure/plugins/orphanedVersionStorage.js'
