import { saveRsvp } from './_lib/http.js';

export function POST(request) {
  return saveRsvp(request);
}
