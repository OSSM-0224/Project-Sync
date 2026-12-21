import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../utils/errors.ts';

const EXTENSION_DIR = path.resolve(process.cwd(), 'extension');
const ALLOWED_FILES = [
  'manifest.json',
  'selectors.js',
  'background.js',
  'content.js',
  'popup.html',
  'popup.css',
  'popup.js',
  'vendor/fuse.min.js',
  'README.md',
];

export interface ExtensionFileItem {
  filename: string;
  language: string;
  content: string;
}

function detectLanguage(filename: string): string {
  if (filename.endsWith('.json')) return 'json';
  if (filename.endsWith('.js')) return 'javascript';
  if (filename.endsWith('.html')) return 'html';
  if (filename.endsWith('.css')) return 'css';
  if (filename.endsWith('.md')) return 'markdown';
  return 'text';
}

export const extensionBundleService = {
  listFiles(): ExtensionFileItem[] {
    const items: ExtensionFileItem[] = [];
    for (const filename of ALLOWED_FILES) {
      const resolved = path.resolve(EXTENSION_DIR, filename);
      if (!resolved.startsWith(EXTENSION_DIR + path.sep)) continue;
      if (!fs.existsSync(resolved)) continue;
      items.push({
        filename,
        language: detectLanguage(filename),
        content: fs.readFileSync(resolved, 'utf8'),
      });
    }
    return items;
  },

  readSingleFile(filename: string): ExtensionFileItem {
    if (!ALLOWED_FILES.includes(filename)) {
      throw new AppError(404, 'Extension file not found.');
    }
    const resolved = path.resolve(EXTENSION_DIR, filename);
    if (!resolved.startsWith(EXTENSION_DIR + path.sep) || !fs.existsSync(resolved)) {
      throw new AppError(404, 'Extension file not found.');
    }
    return {
      filename,
      language: detectLanguage(filename),
      content: fs.readFileSync(resolved, 'utf8'),
    };
  },
};
