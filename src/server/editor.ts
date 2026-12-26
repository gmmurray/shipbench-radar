import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { env, platform } from 'node:process';

/**
 * Opens a registered project's folder in an editor. Resolves once the editor
 * process has started; rejects if it can't be found or started. The path
 * always comes from the registry, never from a request.
 */
export type OpenEditor = (projectPath: string) => Promise<void>;

/**
 * VS Code's executable. On Windows the `code` on PATH is `code.cmd`, which
 * Node can only run through a shell, and a shell would parse the path. So
 * find `Code.exe` instead: `code.cmd` sits in its `bin` folder, else the
 * default install locations. Elsewhere `code` is a real executable.
 */
export function findVsCode(
  environment: NodeJS.ProcessEnv = env,
  exists: (path: string) => boolean = existsSync,
): string | null {
  if (platform !== 'win32') return 'code';
  const fromPath = (environment.PATH ?? environment.Path ?? '')
    .split(delimiter)
    .filter(dir => dir && exists(join(dir, 'code.cmd')))
    .map(dir => join(dir, '..', 'Code.exe'));
  const installs = [
    environment.LOCALAPPDATA &&
      join(environment.LOCALAPPDATA, 'Programs', 'Microsoft VS Code'),
    environment.ProgramFiles &&
      join(environment.ProgramFiles, 'Microsoft VS Code'),
  ]
    .filter((dir): dir is string => Boolean(dir))
    .map(dir => join(dir, 'Code.exe'));
  return (
    [...fromPath, ...installs].find(candidate => exists(candidate)) ?? null
  );
}

/** Open `projectPath` in VS Code, as `code <path>` would. */
export const openInVsCode: OpenEditor = projectPath => {
  if (!isAbsolute(projectPath)) {
    return Promise.reject(new Error(`Not an absolute path: ${projectPath}`));
  }
  const executable = findVsCode();
  if (!executable) {
    return Promise.reject(
      new Error(
        'VS Code was not found: no code.cmd on PATH and no Code.exe in the default install locations.',
      ),
    );
  }
  // Inherited from a VS Code terminal, this would make Code.exe run the
  // path as a Node script instead of opening it.
  const { ELECTRON_RUN_AS_NODE: _, ...childEnv } = env;
  return new Promise((resolve, reject) => {
    // No shell: the path is a single argument, never parsed as a command.
    const child = spawn(executable, [projectPath], {
      detached: true,
      stdio: 'ignore',
      env: childEnv,
    });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
};
