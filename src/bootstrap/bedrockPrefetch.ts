import { prefetchBedrockIfSafe as runBedrockPrefetch } from '../application/startup/bedrockPrefetch.js'
import {
  isAwsAuthRefreshFromProjectSettings,
  isAwsCredentialExportFromProjectSettings,
  refreshAndGetAwsCredentials,
} from '../utils/auth.js'
import { checkHasTrustDialogAccepted } from '../utils/config.js'
import { getModelStrings } from '../utils/model/modelStrings.js'
import { getInitialSettings } from '../utils/settings/settings.js'
import { getIsNonInteractiveSession } from './state.js'

/** Compose Bedrock startup prefetching from auth and model infrastructure. */
export function prefetchBedrockIfSafe(): void {
  runBedrockPrefetch({
    hasAwsAuthRefresh: () => Boolean(getInitialSettings().awsAuthRefresh),
    hasAwsCredentialExport: () =>
      Boolean(getInitialSettings().awsCredentialExport),
    isAwsAuthRefreshFromProjectSettings,
    isAwsCredentialExportFromProjectSettings,
    hasTrust: checkHasTrustDialogAccepted,
    isNonInteractiveSession: getIsNonInteractiveSession,
    refreshAwsCredentials: refreshAndGetAwsCredentials,
    initializeModelStrings: () => {
      getModelStrings()
    },
  })
}
