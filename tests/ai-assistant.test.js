import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestAiAssistant } from '../src/features/aiAssistant.js';

const configured = { AI_API_KEY: 'test-secret', AI_MODEL: 'test-model', AI_API_URL: 'https://ai.example/v1' };

test('AI assistant refuses requests until provider credentials are configured', async () => {
  await assert.rejects(
    requestAiAssistant({ domain: 'study', task: 'explain', prompt: 'photosynthesis', env: {} }),
    (error) => error.code === 'AI_NOT_CONFIGURED',
  );
});

test('AI assistant sends bounded prompts to the configured compatible endpoint', async () => {
  let request;
  const result = await requestAiAssistant({
    domain: 'study', task: 'explain', prompt: 'photosynthesis',
    env: configured,
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Plants convert light into chemical energy.' } }] }) };
    },
  });
  assert.equal(result, 'Plants convert light into chemical energy.');
  assert.equal(request.url, 'https://ai.example/v1/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer test-secret');
  const body = JSON.parse(request.options.body);
  assert.equal(body.model, 'test-model');
  assert.equal(body.max_tokens, 800);
  assert.match(body.messages[0].content, /study/);
  assert.equal(body.messages[1].content, 'photosynthesis');
});

test('AI assistant rejects oversized prompts before making a request', async () => {
  let called = false;
  await assert.rejects(
    requestAiAssistant({
      domain: 'study', task: 'explain', prompt: 'x'.repeat(1_601), env: configured,
      fetchImpl: async () => { called = true; },
    }),
    /1–1,600/,
  );
  assert.equal(called, false);
});

test('AI assistant handles provider rate limits without exposing response content', async () => {
  await assert.rejects(
    requestAiAssistant({
      domain: 'study', task: 'explain', prompt: 'test', env: configured,
      fetchImpl: async () => ({ ok: false, status: 429 }),
    }),
    (error) => error.code === 'AI_RATE_LIMIT',
  );
});

test('AI assistant rejects insecure remote provider URLs', async () => {
  await assert.rejects(
    requestAiAssistant({
      domain: 'study', task: 'explain', prompt: 'test',
      env: { ...configured, AI_API_URL: 'http://remote.example/v1' },
      fetchImpl: async () => { throw new Error('must not call fetch'); },
    }),
    /HTTPS/,
  );
});
