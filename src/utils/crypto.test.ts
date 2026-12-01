import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFileSize,
  validateFileSize,
  formatDuration,
  generateSafetyNumber,
  encryptTextMessage,
  decryptTextMessage
} from './crypto';

test('formatFileSize formats bytes, KB, and MB accurately', () => {
  assert.equal(formatFileSize(0), '0 Bytes');
  assert.equal(formatFileSize(1024), '1 KB');
  assert.equal(formatFileSize(1024 * 1024 * 3.5), '3.5 MB');
});

test('validateFileSize guards against oversized files', () => {
  const underLimit = validateFileSize(1024 * 1024 * 5, 10);
  assert.equal(underLimit.valid, true);

  const overLimit = validateFileSize(1024 * 1024 * 15, 10);
  assert.equal(overLimit.valid, false);
  assert.match(overLimit.error || '', /exceeds maximum allowed size of 10MB/);
});

test('formatDuration formats seconds to MM:SS string', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(3600), '60:00');
});

test('generateSafetyNumber outputs deterministic 60-digit safety string', async () => {
  const code1 = await generateSafetyNumber('user_123', 'user_456');
  const code2 = await generateSafetyNumber('user_456', 'user_123');
  // Must be symmetric irrespective of parameter order
  assert.equal(code1, code2);
  const blocks = code1.split(' ');
  assert.equal(blocks.length, 12);
});

test('encrypt and decrypt round trip works seamlessly', async () => {
  const original = 'Hello! Welcome to ChatFlare Ultra E2EE 2026.';
  const pass = 'super-secret-room-key-xyz';

  const { ciphertext, iv } = await encryptTextMessage(original, pass);
  assert.notEqual(ciphertext, original);

  const decrypted = await decryptTextMessage(ciphertext, iv, pass);
  assert.equal(decrypted, original);
});

test('decrypt with invalid passphrase returns safe error message', async () => {
  const original = 'Top secret data';
  const { ciphertext, iv } = await encryptTextMessage(original, 'keyA');
  const decrypted = await decryptTextMessage(ciphertext, iv, 'wrongKeyB');
  assert.match(decrypted, /Encrypted message/);
});
