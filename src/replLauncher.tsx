import React from 'react';
import type { StatsStore } from './context/stats.js';
import type { Root } from './ink.js';
import type { Props as REPLProps } from './screens/REPL.js';
import type { QueryDeps } from './application/ports/queryDeps.js';
import { lazyBtwSideQuestionRuntime } from './bootstrap/lazyBtwSideQuestionRuntime.js';
import { lazyHooksConfigCommandRuntime } from './bootstrap/lazyHooksConfigCommandRuntime.js';
import { createInteractiveRemoteControlPermissionRuntime } from './bootstrap/remoteControlPermissions.js';
import { handleInteractiveRemoteControlInboundMessage } from './bootstrap/remoteControlInboundMessages.js';
import { publishInteractiveRemoteControlSystemInit } from './bootstrap/remoteControlSystemInit.js';
import { handleInteractiveRemoteControlPermissionMode } from './bootstrap/remoteControlPermissionMode.js';
import { handleInteractiveRemoteControlModel } from './bootstrap/remoteControlModel.js';
import { handleInteractiveRemoteControlThinking } from './bootstrap/remoteControlThinking.js';
import { handleInteractiveRemoteControlStateChange } from './bootstrap/remoteControlStateChange.js';
import { interactiveRemoteControlFailureRuntime } from './bootstrap/remoteControlFailures.js';
import { interactiveRemoteControlSessionRuntime } from './bootstrap/remoteControlSession.js';
import { openInteractiveTranscriptInExternalEditor } from './bootstrap/transcriptExternalEditor.js';
import { openInteractiveWorkspaceSearchResult } from './bootstrap/workspaceSearchResult.js';
import type { AppState } from './state/AppStateStore.js';
import type { FpsMetrics } from './utils/fpsTracker.js';
type AppWrapperProps = {
  getFpsMetrics: () => FpsMetrics | undefined;
  stats?: StatsStore;
  initialState: AppState;
};
type ProductionQueryDepsModule = {
  productionDeps(): QueryDeps;
};
function loadProductionQueryDeps(): QueryDeps {
  return (require('./bootstrap/queryDeps.js') as ProductionQueryDepsModule).productionDeps();
}
export async function launchRepl(root: Root, appProps: AppWrapperProps, replProps: Omit<REPLProps, 'loadQueryDeps' | 'btwSideQuestionRuntime' | 'hooksConfigCommandRuntime' | 'createRemoteControlPermissionRuntime' | 'handleRemoteControlInboundMessage' | 'publishRemoteControlSystemInit' | 'handleRemoteControlPermissionMode' | 'handleRemoteControlModel' | 'handleRemoteControlThinking' | 'handleRemoteControlStateChange' | 'remoteControlFailureRuntime' | 'remoteControlSessionRuntime' | 'openTranscriptInExternalEditor' | 'openWorkspaceSearchResult'>, renderAndRun: (root: Root, element: React.ReactNode) => Promise<void>): Promise<void> {
  const [{ App }, { REPL }, { hookHelperCommandRuntime }, {
    HookHelperCommandRuntimeProvider
  }, { permissionRequestHookRuntime }, {
    PermissionRequestHookRuntimeProvider
  }] = await Promise.all([
    import('./components/App.js'),
    import('./screens/REPL.js'),
    import('./bootstrap/hookHelperCommands.js'),
    import('./presentation/hookHelperCommandRuntime.js'),
    import('./bootstrap/permissionRequestHooks.js'),
    import('./presentation/permissionRequestHookRuntime.js')
  ]);
  await renderAndRun(root, <App {...appProps}>
      <HookHelperCommandRuntimeProvider runtime={hookHelperCommandRuntime}>
        <PermissionRequestHookRuntimeProvider runtime={permissionRequestHookRuntime}>
          <REPL {...replProps} loadQueryDeps={loadProductionQueryDeps} btwSideQuestionRuntime={lazyBtwSideQuestionRuntime} hooksConfigCommandRuntime={lazyHooksConfigCommandRuntime} createRemoteControlPermissionRuntime={createInteractiveRemoteControlPermissionRuntime} handleRemoteControlInboundMessage={handleInteractiveRemoteControlInboundMessage} publishRemoteControlSystemInit={publishInteractiveRemoteControlSystemInit} handleRemoteControlPermissionMode={handleInteractiveRemoteControlPermissionMode} handleRemoteControlModel={handleInteractiveRemoteControlModel} handleRemoteControlThinking={handleInteractiveRemoteControlThinking} handleRemoteControlStateChange={handleInteractiveRemoteControlStateChange} remoteControlFailureRuntime={interactiveRemoteControlFailureRuntime} remoteControlSessionRuntime={interactiveRemoteControlSessionRuntime} openTranscriptInExternalEditor={openInteractiveTranscriptInExternalEditor} openWorkspaceSearchResult={openInteractiveWorkspaceSearchResult} />
        </PermissionRequestHookRuntimeProvider>
      </HookHelperCommandRuntimeProvider>
    </App>);
}
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJuYW1lcyI6WyJSZWFjdCIsIlN0YXRzU3RvcmUiLCJSb290IiwiUHJvcHMiLCJSRVBMUHJvcHMiLCJBcHBTdGF0ZSIsIkZwc01ldHJpY3MiLCJBcHBXcmFwcGVyUHJvcHMiLCJnZXRGcHNNZXRyaWNzIiwic3RhdHMiLCJpbml0aWFsU3RhdGUiLCJsYXVuY2hSZXBsIiwicm9vdCIsImFwcFByb3BzIiwicmVwbFByb3BzIiwicmVuZGVyQW5kUnVuIiwiZWxlbWVudCIsIlJlYWN0Tm9kZSIsIlByb21pc2UiLCJBcHAiLCJSRVBMIl0sInNvdXJjZXMiOlsicmVwbExhdW5jaGVyLnRzeCJdLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgUmVhY3QgZnJvbSAncmVhY3QnXG5pbXBvcnQgdHlwZSB7IFN0YXRzU3RvcmUgfSBmcm9tICcuL2NvbnRleHQvc3RhdHMuanMnXG5pbXBvcnQgdHlwZSB7IFJvb3QgfSBmcm9tICcuL2luay5qcydcbmltcG9ydCB0eXBlIHsgUHJvcHMgYXMgUkVQTFByb3BzIH0gZnJvbSAnLi9zY3JlZW5zL1JFUEwuanMnXG5pbXBvcnQgdHlwZSB7IEFwcFN0YXRlIH0gZnJvbSAnLi9zdGF0ZS9BcHBTdGF0ZVN0b3JlLmpzJ1xuaW1wb3J0IHR5cGUgeyBGcHNNZXRyaWNzIH0gZnJvbSAnLi91dGlscy9mcHNUcmFja2VyLmpzJ1xuXG50eXBlIEFwcFdyYXBwZXJQcm9wcyA9IHtcbiAgZ2V0RnBzTWV0cmljczogKCkgPT4gRnBzTWV0cmljcyB8IHVuZGVmaW5lZFxuICBzdGF0cz86IFN0YXRzU3RvcmVcbiAgaW5pdGlhbFN0YXRlOiBBcHBTdGF0ZVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbGF1bmNoUmVwbChcbiAgcm9vdDogUm9vdCxcbiAgYXBwUHJvcHM6IEFwcFdyYXBwZXJQcm9wcyxcbiAgcmVwbFByb3BzOiBSRVBMUHJvcHMsXG4gIHJlbmRlckFuZFJ1bjogKHJvb3Q6IFJvb3QsIGVsZW1lbnQ6IFJlYWN0LlJlYWN0Tm9kZSkgPT4gUHJvbWlzZTx2b2lkPixcbik6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCB7IEFwcCB9ID0gYXdhaXQgaW1wb3J0KCcuL2NvbXBvbmVudHMvQXBwLmpzJylcbiAgY29uc3QgeyBSRVBMIH0gPSBhd2FpdCBpbXBvcnQoJy4vc2NyZWVucy9SRVBMLmpzJylcbiAgYXdhaXQgcmVuZGVyQW5kUnVuKFxuICAgIHJvb3QsXG4gICAgPEFwcCB7Li4uYXBwUHJvcHN9PlxuICAgICAgPFJFUEwgey4uLnJlcGxQcm9wc30gLz5cbiAgICA8L0FwcD4sXG4gIClcbn1cbiJdLCJtYXBwaW5ncyI6IkFBQUEsT0FBT0EsS0FBSyxNQUFNLE9BQU87QUFDekIsY0FBY0MsVUFBVSxRQUFRLG9CQUFvQjtBQUNwRCxjQUFjQyxJQUFJLFFBQVEsVUFBVTtBQUNwQyxjQUFjQyxLQUFLLElBQUlDLFNBQVMsUUFBUSxtQkFBbUI7QUFDM0QsY0FBY0MsUUFBUSxRQUFRLDBCQUEwQjtBQUN4RCxjQUFjQyxVQUFVLFFBQVEsdUJBQXVCO0FBRXZELEtBQUtDLGVBQWUsR0FBRztFQUNyQkMsYUFBYSxFQUFFLEdBQUcsR0FBR0YsVUFBVSxHQUFHLFNBQVM7RUFDM0NHLEtBQUssQ0FBQyxFQUFFUixVQUFVO0VBQ2xCUyxZQUFZLEVBQUVMLFFBQVE7QUFDeEIsQ0FBQztBQUVELE9BQU8sZUFBZU0sVUFBVUEsQ0FDOUJDLElBQUksRUFBRVYsSUFBSSxFQUNWVyxRQUFRLEVBQUVOLGVBQWUsRUFDekJPLFNBQVMsRUFBRVYsU0FBUyxFQUNwQlcsWUFBWSxFQUFFLENBQUNILElBQUksRUFBRVYsSUFBSSxFQUFFYyxPQUFPLEVBQUVoQixLQUFLLENBQUNpQixTQUFTLEVBQUUsR0FBR0MsT0FBTyxDQUFDLElBQUksQ0FBQyxDQUN0RSxFQUFFQSxPQUFPLENBQUMsSUFBSSxDQUFDLENBQUM7RUFDZixNQUFNO0lBQUVDO0VBQUksQ0FBQyxHQUFHLE1BQU0sTUFBTSxDQUFDLHFCQUFxQixDQUFDO0VBQ25ELE1BQU07SUFBRUM7RUFBSyxDQUFDLEdBQUcsTUFBTSxNQUFNLENBQUMsbUJBQW1CLENBQUM7RUFDbEQsTUFBTUwsWUFBWSxDQUNoQkgsSUFBSSxFQUNKLENBQUMsR0FBRyxDQUFDLElBQUlDLFFBQVEsQ0FBQztBQUN0QixNQUFNLENBQUMsSUFBSSxDQUFDLElBQUlDLFNBQVMsQ0FBQztBQUMxQixJQUFJLEVBQUUsR0FBRyxDQUNQLENBQUM7QUFDSCIsImlnbm9yZUxpc3QiOltdfQ==
