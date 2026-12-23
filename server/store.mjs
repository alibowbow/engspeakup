import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

/** ~/.config/speakup-studio/chatgpt.json (or %APPDATA% on Windows); outside the repository on purpose. */
export function defaultCredentialPath(env = process.env) {
  if (env.SPEAKUP_HOME) return join(env.SPEAKUP_HOME, 'chatgpt.json');
  const base = env.XDG_CONFIG_HOME || (process.platform === 'win32' && env.APPDATA) || join(homedir(), '.config');
  return join(base, 'speakup-studio', 'chatgpt.json');
}

/** A JSON file only its owner can read, replaced atomically. */
export function createStore(path = defaultCredentialPath()) {
  return {
    path,
    async read() {
      try {
        return JSON.parse(await readFile(path, 'utf8'));
      } catch (error) {
        if (error.code === 'ENOENT') return {};
        throw error;
      }
    },
    async write(value) {
      await mkdir(dirname(path), { recursive: true, mode: 0o700 });
      const draft = `${path}.${process.pid}.tmp`;
      try {
        await writeFile(draft, JSON.stringify(value, null, 2), { mode: 0o600 });
        await chmod(draft, 0o600);
        await rename(draft, path);
      } catch (error) {
        await rm(draft, { force: true });
        throw error;
      }
    },
  };
}
