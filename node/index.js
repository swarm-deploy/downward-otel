'use strict';

const { load, shortServiceName } = require('@swarm-deploy/downward');

const downwardDetector = {
  detect() {
    const { stack, service, task, node } = load();
    const attributes = {};

    if (stack.name !== '') {
      attributes['docker.swarm.stack.name'] = stack.name;
      attributes['service.namespace'] = stack.name;
    }
    if (service.id !== '') {
      attributes['docker.swarm.service.id'] = service.id;
    }
    if (service.name !== '') {
      attributes['docker.swarm.service.name'] = service.name;
      attributes['service.name'] = shortServiceName(stack.name, service.name);
    }
    if (task.id !== '') {
      attributes['docker.swarm.task.id'] = task.id;
      attributes['service.instance.id'] = task.id;
    }
    if (task.name !== '') {
      attributes['docker.swarm.task.name'] = task.name;
    }
    if (task.slot !== null) {
      attributes['docker.swarm.task.slot'] = task.slot;
    }
    if (node.id !== '') {
      attributes['docker.swarm.node.id'] = node.id;
      attributes['host.id'] = node.id;
    }
    if (node.name !== '') {
      attributes['docker.swarm.node.name'] = node.name;
      attributes['host.name'] = node.name;
    }
    if (Object.keys(attributes).length > 0) {
      attributes['container.runtime.name'] = 'docker';
    }

    return { attributes };
  },
};

module.exports = { downwardDetector };
