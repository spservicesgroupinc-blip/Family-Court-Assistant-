import { resolutionHandler } from '../server/resolution.js';
import { caller, key, spend, store, trusted } from '../server/online.js';

export const POST = resolutionHandler({ key, store, trusted, caller, spend });
