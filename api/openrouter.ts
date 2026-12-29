import { aiHandler } from '../server/ai.js';
import { key, spend, trusted } from '../server/online.js';

const handle = aiHandler({ key, spend, trusted });
export const GET = handle;
export const POST = handle;
