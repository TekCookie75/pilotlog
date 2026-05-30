// src/utils/uuid.js
// No npm package needed. The Web Crypto API is available in all modern browsers
// and Node.js 19+ (Section 4.5).
export function randomUUID() {
  // crypto.randomUUID() produces RFC 4122 version 4 UUIDs
  return crypto.randomUUID();
}
