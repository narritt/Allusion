// Jest's global `structuredClone` comes from Node's realm, so the Dates it clones fail fake-indexeddb's
// `instanceof Date` check and aren't indexed (date searches find nothing). Without it, fake-indexeddb
// falls back to a JS clone that creates Dates in the test realm.
delete globalThis.structuredClone;
require('fake-indexeddb/auto');
