# downward-otel

OpenTelemetry resource detector for Docker Swarm metadata provided by [`swarm-deploy/downward`](https://github.com/swarm-deploy/downward).

```go
res, err := resource.New(
    ctx,
    resource.WithDetectors(downwardotel.NewDetector()),
)
```

The detector maps Swarm metadata to standard OpenTelemetry resource attributes and preserves the original values under `docker.swarm.*`.

## OpenTelemetry setup

```go
package main

import (
    "context"
    "log"

    downwardotel "github.com/swarm-deploy/downward-otel/go"
    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/sdk/resource"
    sdktrace "go.opentelemetry.io/otel/sdk/trace"
)

func main() {
    ctx := context.Background()

    res, err := resource.New(
        ctx,
        resource.WithDetectors(downwardotel.NewDetector()),
    )
    if err != nil {
        log.Fatal(err)
    }

    tracerProvider := sdktrace.NewTracerProvider(
        sdktrace.WithResource(res),
    )

    otel.SetTracerProvider(tracerProvider)
}
```

## Node.js

```bash
npm install @swarm-deploy/downward-otel @opentelemetry/resources@2.12.0 \
    @opentelemetry/sdk-node@0.223.0 @opentelemetry/api@1.9.1 \
    @opentelemetry/sdk-trace@2.12.0
```

Save this example as `tracing.cjs` and run `node tracing.cjs`. It exports one
span to the console and shuts down the SDK.

```js
const { trace } = require('@opentelemetry/api');
const { NodeSDK } = require('@opentelemetry/sdk-node');
const { processDetector, hostDetector, envDetector } = require('@opentelemetry/resources');
const { ConsoleSpanExporter, SimpleSpanProcessor } = require('@opentelemetry/sdk-trace');
const { downwardDetector } = require('@swarm-deploy/downward-otel');

const spanProcessor = new SimpleSpanProcessor({ exporter: new ConsoleSpanExporter() });
const sdk = new NodeSDK({
  resourceDetectors: [processDetector, hostDetector, downwardDetector, envDetector],
  metricReaders: [],
  logRecordProcessors: [],
  spanProcessors: [spanProcessor],
});

async function main() {
  sdk.start();
  try {
    trace.getTracer('example').startSpan('example-request').end();
    await spanProcessor.forceFlush();
  } finally {
    await sdk.shutdown();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
```

In a CommonJS server, start the SDK before loading modules you instrument,
such as Express or pg. The explicit `resourceDetectors` array replaces the SDK
defaults and the selection from `OTEL_NODE_RESOURCE_DETECTORS`. When detectors
return the same key, the later detector wins. In this example, Swarm host
metadata overrides local host metadata and `OTEL_RESOURCE_ATTRIBUTES` can
override detector values. `OTEL_SERVICE_NAME` takes precedence for
`service.name`. The detector supplies the full name separately as
`docker.swarm.service.name`.

With no Swarm metadata, the detector returns `{ attributes: {} }`. With an
invalid `SWARM_TASK_SLOT`, calling `downwardDetector.detect()` directly throws
the [Downward SDK error](https://github.com/swarm-deploy/downward#nodejs).
OpenTelemetry's `detectResources()` and `NodeSDK` skip the failed detector and
keep the other detectors' results.

See [the npm package README](node/README.md) for local and CI checks.
Release `@swarm-deploy/downward` first, then release
`@swarm-deploy/downward-otel` with its versioned SDK dependency.
