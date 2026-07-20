import React from 'react';
import type {
  LocalJSXCommandCall,
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js';
import { Login } from '../login/login.js';
import {
  type ExtraUsageResult,
  runExtraUsage,
} from './extra-usage-core.js';

export type ExtraUsageLoginRenderer = (props: {
  startingMessage: string;
  onDone(success: boolean): void;
}) => React.ReactNode;

export type ExtraUsageCommandDependencies = Readonly<{
  runExtraUsage(): Promise<ExtraUsageResult>;
  renderLogin: ExtraUsageLoginRenderer;
}>;

export function createExtraUsageCommandCall(
  dependencies: ExtraUsageCommandDependencies,
): LocalJSXCommandCall {
  return async (onDone, context) => {
    const result = await dependencies.runExtraUsage();
    if (result.type === 'message') {
      onDone(result.value);
      return null;
    }
    return dependencies.renderLogin({
      startingMessage:
        'Starting new login following /extra-usage. Exit with Ctrl-C to use existing account.',
      onDone: success => {
        context.onChangeAPIKey();
        onDone(success ? 'Login successful' : 'Login interrupted');
      },
    });
  };
}

const compatibilityExtraUsageCall = createExtraUsageCommandCall({
  runExtraUsage,
  renderLogin: props => <Login {...props} />,
});

export async function call(onDone: LocalJSXCommandOnDone, context: LocalJSXCommandContext): Promise<React.ReactNode | null> {
  return compatibilityExtraUsageCall(onDone, context, '');
}
