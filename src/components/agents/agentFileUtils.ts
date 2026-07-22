// Compatibility facade for historical agent editor callers.
export {
  deleteAgentFromFile,
  formatAgentAsMarkdown,
  getActualAgentFilePath,
  getActualRelativeAgentFilePath,
  getNewAgentFilePath,
  getNewRelativeAgentFilePath,
  saveAgentToFile,
  updateAgentFile,
} from '../../infrastructure/agents/agentFilePersistence.js'
