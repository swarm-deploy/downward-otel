'use strict';

const assert = require('node:assert/strict');
const { trace } = require('@opentelemetry/api');
const { NodeSDK } = require('@opentelemetry/sdk-node');
const { processDetector, hostDetector, envDetector } = require('@opentelemetry/resources');
const { InMemorySpanExporter, SimpleSpanProcessor } = require('@opentelemetry/sdk-trace');
const { downwardDetector } = require('@swarm-deploy/downward-otel');

async function exportSpan() {
  const exporter = new InMemorySpanExporter();
  const processor = new SimpleSpanProcessor({ exporter });
  const sdk = new NodeSDK({
    resourceDetectors: [processDetector, hostDetector, downwardDetector, envDetector],
    metricReaders: [],
    logRecordProcessors: [],
    spanProcessors: [processor],
  });

  sdk.start();
  try {
    trace.getTracer('downward-test').startSpan('synthetic-request').end();
    await processor.forceFlush();
    const spans = exporter.getFinishedSpans();
    assert.equal(spans.length, 1);
    const [span] = spans;
    assert.equal(span.name, 'synthetic-request');
    await span.resource.waitForAsyncAttributes?.();
    const attributes = span.resource.attributes;
    assert.equal(attributes['process.pid'], process.pid);
    assert.equal(attributes['process.runtime.version'], process.versions.node);
    return attributes;
  } finally {
    await sdk.shutdown();
  }
}

exportSpan().then(
  (attributes) => console.log(JSON.stringify(attributes)),
  (error) => {
    console.error(error);
    process.exitCode = 1;
  },
);
