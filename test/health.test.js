const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../server');

test('GET /api/health returns ok', async (t) => {
  const res = await request(app).get('/api/health');
  assert.strictEqual(res.status, 200);
  assert.ok(res.body);
  assert.strictEqual(res.body.status, 'ok');
  assert.ok(typeof res.body.timestamp === 'string');
});
