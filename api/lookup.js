import { lookupGuest } from './_lib/http.js';

export function GET(request) {
  return lookupGuest(request);
}
