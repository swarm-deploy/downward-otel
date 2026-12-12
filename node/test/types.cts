import { load, shortServiceName, toMap } from '@swarm-deploy/downward';
import { downwardDetector } from '@swarm-deploy/downward-otel';
import type { ResourceDetector } from '@opentelemetry/resources';

const info = load({ SWARM_STACK_NAME: 'billing', SWARM_SERVICE_NAME: 'billing_api' });
const name: string = shortServiceName(info.stack.name, info.service.name);
const slot: number | null = info.task.slot;
const mappedSlot: number | null = toMap(info).SWARM_TASK_SLOT;
const detector: ResourceDetector = downwardDetector;

// @ts-expect-error A missing slot is null.
const requiredSlot: number = info.task.slot;
// @ts-expect-error The environment map also preserves missing slots as null.
const requiredMappedSlot: number = toMap(info).SWARM_TASK_SLOT;
