import { promises as fs } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), '.data');

function fileNameForKey(key: string): string {
  const safe = key.replace(/[^a-z0-9._-]/gi, '_');
  return safe + '.json';
}

function filePathForKey(key: string): string {
  return path.join(DATA_DIR, fileNameForKey(key));
}

async function ensureDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function storeGet(key: string): Promise<{ value: string | null }> {
  try {
    await ensureDir();
    const fp = filePathForKey(key);
    const raw = await fs.readFile(fp, 'utf8');
    return { value: raw };
  } catch {
    return { value: null };
  }
}

export async function storeSet(key: string, value: string): Promise<boolean> {
  try {
    await ensureDir();
    await fs.writeFile(filePathForKey(key), value, 'utf8');
    return true;
  } catch (err) {
    console.error('storeSet failed', key, err);
    return false;
  }
}

export async function storeDelete(key: string): Promise<boolean> {
  try {
    await ensureDir();
    await fs.unlink(filePathForKey(key));
    return true;
  } catch {
    return false;
  }
}

export async function storeList(prefix: string): Promise<{ keys: string[] }> {
  try {
    await ensureDir();
    const entries = await fs.readdir(DATA_DIR);
    const keys = entries
      .filter((f) => f.startsWith(prefix.replace(/[^a-z0-9._-]/gi, '_')))
      .map((f) => f.replace(/\.json$/, ''))
      .sort();
    return { keys };
  } catch {
    return { keys: [] };
  }
}
