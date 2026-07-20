import type React from 'react';
import type {
  LocalJSXCommandCall,
  LocalJSXCommandContext,
  LocalJSXCommandOnDone,
} from '../../types/command.js';
import type { ExtraUsageResult } from './extra-usage-core.js';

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

export async function call(
  _onDone: LocalJSXCommandOnDone,
  _context: LocalJSXCommandContext,
): Promise<React.ReactNode | null> {
  throw new Error('Extra usage command runtime was not configured');
}
