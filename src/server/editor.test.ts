import { join } from 'node:path';
import { platform } from 'node:process';
import { describe, expect, it } from 'vitest';
import { findVsCode } from './editor.ts';

describe.runIf(platform === 'win32')('findVsCode on Windows', () => {
  const bin = 'C:\\VS Code\\bin';
  const exe = 'C:\\VS Code\\Code.exe';
  const local = 'C:\\Local';
  const localExe = join(local, 'Programs', 'Microsoft VS Code', 'Code.exe');

  it('uses the Code.exe beside the code.cmd on PATH', () => {
    const files = new Set([join(bin, 'code.cmd'), exe, localExe]);
    const found = findVsCode(
      { PATH: `C:\\Other;${bin}`, LOCALAPPDATA: local },
      path => files.has(path),
    );
    expect(found).toBe(exe);
  });

  it('falls back to the default user install', () => {
    const files = new Set([localExe]);
    expect(
      findVsCode({ PATH: 'C:\\Other', LOCALAPPDATA: local }, path =>
        files.has(path),
      ),
    ).toBe(localExe);
  });

  it('returns null when VS Code is nowhere', () => {
    expect(findVsCode({ PATH: 'C:\\Other' }, () => false)).toBeNull();
  });
});
