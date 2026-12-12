'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { hostname } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { swarmEnv, swarmAttributes, unrelated, invalidSlot } = require('./metadata.cjs');

function spanAttributes(env) {
  return JSON.parse(execFileSync(process.execPath, [join(__dirname, 'span.cjs')], {
    env,
    encoding: 'utf8',
    timeout: 15_000,
  }));
}

function assertWithoutDownward(attributes) {
  for (const key of Object.keys(attributes)) {
    assert.equal(key.startsWith('docker.swarm.'), false, key);
  }
  assert.equal(Object.hasOwn(attributes, 'container.runtime.name'), false);
  assert.equal(Object.hasOwn(attributes, 'service.namespace'), false);
  assert.equal(Object.hasOwn(attributes, 'service.instance.id'), false);
  assert.notEqual(attributes['service.name'], 'api');
  assert.notEqual(attributes['host.id'], 'node-id');
  assert.equal(attributes['host.name'], hostname());
}

test('NodeSDK exports all Swarm attributes and retains process metadata', (t) => {
  const attributes = spanAttributes({ ...swarmEnv, UNRELATED: unrelated });
  assert.deepEqual(
    Object.fromEntries(Object.keys(swarmAttributes).map(key => [key, attributes[key]])),
    swarmAttributes,
  );
  assert.equal(attributes['process.runtime.name'], 'nodejs');
  assert.equal(attributes['telemetry.sdk.language'], 'nodejs');
  assert.equal(JSON.stringify(attributes).includes(unrelated), false);
  t.diagnostic(`Exported span resource attributes: ${JSON.stringify(attributes)}`);
});

test('OTEL_SERVICE_NAME takes precedence over resource attributes and the short Swarm name', () => {
  const env = {
    ...swarmEnv,
    OTEL_RESOURCE_ATTRIBUTES: 'service.name=from-resource,test.source=environment',
  };
  assert.equal(spanAttributes(env)['service.name'], 'from-resource');
  const attributes = spanAttributes({
    ...env,
    OTEL_SERVICE_NAME: 'from-service-name',
  });
  assert.equal(attributes['service.name'], 'from-service-name');
  assert.equal(attributes['docker.swarm.service.name'], 'billing_api');
  assert.equal(attributes['test.source'], 'environment');
});

test('tasks of one service share service.name and have separate service.instance.id values', () => {
  const first = spanAttributes(swarmEnv);
  const second = spanAttributes({
    ...swarmEnv,
    SWARM_TASK_ID: 'other-task',
    SWARM_TASK_NAME: 'billing_api.3.other-task',
    SWARM_TASK_SLOT: '3',
  });
  assert.equal(first['service.name'], 'api');
  assert.equal(second['service.name'], 'api');
  assert.equal(first['service.instance.id'], 'task-id');
  assert.equal(second['service.instance.id'], 'other-task');
});

test('NodeSDK exports a span outside Swarm without Downward attributes', () => {
  assertWithoutDownward(spanAttributes({}));
});

test('NodeSDK exports a span for an invalid slot with other detectors intact', () => {
  const attributes = spanAttributes({
    ...swarmEnv,
    SWARM_TASK_SLOT: invalidSlot,
    UNRELATED: unrelated,
    OTEL_RESOURCE_ATTRIBUTES: 'test.source=environment',
  });
  assertWithoutDownward(attributes);
  assert.equal(attributes['test.source'], 'environment');
  assert.equal(attributes['process.runtime.name'], 'nodejs');
  assert.equal(JSON.stringify(attributes).includes(invalidSlot), false);
  assert.equal(JSON.stringify(attributes).includes(unrelated), false);
});
