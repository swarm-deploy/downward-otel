'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { detectResources } = require('@opentelemetry/resources');
const { load } = require('@swarm-deploy/downward');
const { swarmEnv, swarmAttributes, unrelated, invalidSlot } = require('./metadata.cjs');

// Each test file runs in its own Node test process with a clean environment.
const envKeys = [...Object.keys(swarmEnv), 'UNRELATED'];
const initialEnv = { ...process.env };
const { downwardDetector } = require('@swarm-deploy/downward-otel');
const envAfterImport = { ...process.env };

test.beforeEach(() => {
  for (const key of envKeys) {
    delete process.env[key];
  }
});

test('import leaves process.env intact and detection returns exactly 14 attributes', () => {
  assert.deepEqual(envAfterImport, initialEnv);

  Object.assign(process.env, swarmEnv, { UNRELATED: unrelated });
  const before = { ...process.env };
  const detected = downwardDetector.detect();
  assert.deepEqual(detected, { attributes: swarmAttributes });
  assert.deepEqual({ ...process.env }, before);
});

test('skips missing and empty sources and reads a new environment on each call', () => {
  process.env.UNRELATED = unrelated;
  assert.deepEqual(downwardDetector.detect(), { attributes: {} });

  Object.assign(process.env, {
    SWARM_SERVICE_ID: '',
    SWARM_SERVICE_NAME: 'billing_api',
    SWARM_TASK_SLOT: '0',
    SWARM_NODE_ID: '',
  });
  assert.deepEqual(downwardDetector.detect(), {
    attributes: {
      'docker.swarm.service.name': 'billing_api',
      'service.name': 'billing_api',
      'docker.swarm.task.slot': 0,
      'container.runtime.name': 'docker',
    },
  });

  process.env.SWARM_STACK_NAME = 'billing';
  process.env.SWARM_SERVICE_NAME = 'billing_billing_api';
  delete process.env.SWARM_TASK_SLOT;
  assert.deepEqual(downwardDetector.detect(), {
    attributes: {
      'docker.swarm.stack.name': 'billing',
      'service.namespace': 'billing',
      'docker.swarm.service.name': 'billing_billing_api',
      'service.name': 'billing_api',
      'container.runtime.name': 'docker',
    },
  });

  process.env.SWARM_SERVICE_NAME = 'other_api';
  assert.deepEqual(downwardDetector.detect(), {
    attributes: {
      'docker.swarm.stack.name': 'billing',
      'service.namespace': 'billing',
      'docker.swarm.service.name': 'other_api',
      'service.name': 'other_api',
      'container.runtime.name': 'docker',
    },
  });
});

test('a zero slot alone identifies the Docker runtime', () => {
  process.env.SWARM_TASK_SLOT = '0';
  assert.deepEqual(downwardDetector.detect(), {
    attributes: { 'docker.swarm.task.slot': 0, 'container.runtime.name': 'docker' },
  });
});

test('direct detection fails with the SDK error and detectResources keeps other detectors', () => {
  Object.assign(process.env, swarmEnv, { SWARM_TASK_SLOT: invalidSlot, UNRELATED: unrelated });
  const expectedError = { name: 'RangeError', message: 'SWARM_TASK_SLOT must be a safe decimal integer' };
  assert.throws(() => load(), expectedError);
  assert.throws(() => downwardDetector.detect(), expectedError);
  const resource = detectResources({
    detectors: [
      { detect: () => ({ attributes: { 'test.before': true } }) },
      downwardDetector,
      { detect: () => ({ attributes: { 'test.after': true } }) },
    ],
  });
  assert.deepEqual(resource.attributes, { 'test.before': true, 'test.after': true });
});
