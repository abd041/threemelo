import {pathToFileURL} from 'node:url';
import {readFragment} from '../lib/vase/config.ts';
import {deserialize} from '../lib/mug/config.ts';

export function validStateFragment(path, fragment) {
  if (typeof fragment !== 'string' || fragment.length > 24000) return false;
  try {
    if (path === '/3d-vase-generator/' && fragment.startsWith('vase=')) {
      readFragment('#' + fragment);
      return true;
    }
    if (path === '/mug-mockup-generator/' && fragment.startsWith('mug=')) {
      const value = new URLSearchParams(fragment).get('mug');
      if (!value) return false;
      deserialize(value);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  try {
    const {path, fragment} = JSON.parse(input);
    process.exitCode = validStateFragment(path, fragment) ? 0 : 1;
  } catch {
    process.exitCode = 1;
  }
}
