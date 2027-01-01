import { DEFAULT_APPS_SCRIPT_URL, gasHandler } from '../server/gas.js';
import { trusted } from '../server/online.js';

const handle = gasHandler({
  appsScriptUrl: (process.env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL).trim(),
  appsScriptSecret: (process.env.APPS_SCRIPT_SECRET ?? '').trim(),
  trusted,
});

export const GET = handle;
export const POST = handle;
