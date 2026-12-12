'use strict';

const swarmEnv = Object.freeze({
  SWARM_STACK_NAME: 'billing',
  SWARM_SERVICE_ID: 'service-id',
  SWARM_SERVICE_NAME: 'billing_api',
  SWARM_TASK_ID: 'task-id',
  SWARM_TASK_NAME: 'billing_api.2.task-id',
  SWARM_TASK_SLOT: '2',
  SWARM_NODE_ID: 'node-id',
  SWARM_NODE_NAME: 'worker-02',
});

const swarmAttributes = Object.freeze({
  'docker.swarm.stack.name': 'billing',
  'docker.swarm.service.id': 'service-id',
  'docker.swarm.service.name': 'billing_api',
  'docker.swarm.task.id': 'task-id',
  'docker.swarm.task.name': 'billing_api.2.task-id',
  'docker.swarm.task.slot': 2,
  'docker.swarm.node.id': 'node-id',
  'docker.swarm.node.name': 'worker-02',
  'service.namespace': 'billing',
  'service.name': 'api',
  'service.instance.id': 'task-id',
  'host.id': 'node-id',
  'host.name': 'worker-02',
  'container.runtime.name': 'docker',
});

const unrelated = 'synthetic-control';
const invalidSlot = 'synthetic-invalid-slot';

module.exports = { swarmEnv, swarmAttributes, unrelated, invalidSlot };
