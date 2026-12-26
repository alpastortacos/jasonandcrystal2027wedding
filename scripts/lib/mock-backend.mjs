// An in-memory Google Sheet with the same shape as api/_lib/backend.js. Installing it makes the
// API routes (in this process) read and write `tabs` instead of the real Sheet.
export function installMockBackend(tabs, { now = '2027-01-01 10:00' } = {}) {
  const mails = [];
  globalThis.__weddingBackend = {
    read: async () => Object.fromEntries(Object.entries(tabs).map(([k, rows]) => [k, rows.map((r) => r.slice())])),
    write: async (tab, updates) => { for (const u of updates) tabs[tab][u.row][u.col] = String(u.value); },
    notify: async (to, subject, text) => { if (to) mails.push({ to, subject, text }); },
    now: () => now,
  };
  return { tabs, mails };
}
