# @swarm-deploy/downward-otel

An OpenTelemetry 2.x resource detector for Docker Swarm. It reads
[Downward metadata](https://github.com/swarm-deploy/downward#environment-contract)
and maps it to standard resource attributes and `docker.swarm.*` attributes.
The package ships CommonJS and TypeScript declarations.

```sh
npm install @swarm-deploy/downward-otel @opentelemetry/resources@^2
```

```js
const { detectResources } = require('@opentelemetry/resources');
const { downwardDetector } = require('@swarm-deploy/downward-otel');

const resource = detectResources({ detectors: [downwardDetector] });
console.log(resource.attributes);
```

See the [complete CommonJS NodeSDK example](https://github.com/swarm-deploy/downward-otel#nodejs)
for detector order, service-name overrides and exporter setup. Outside Swarm,
with the Downward variables unset, the detector returns `{ attributes: {} }`.
A direct `downwardDetector.detect()` call throws the SDK's sanitized error on
an invalid task slot. `detectResources()` skips the failed detector.

## Checks

Run `npm test` from `node/` or run the same check as CI from the repository root.

```sh
docker run --rm -v "$PWD:/src:ro" -w /src/node node:24-alpine npm test
```

The test installs the packed detector into a temporary CommonJS project.
npm resolves `@swarm-deploy/downward` from the exact version in the detector's
manifest. The test verifies the SDK archive integrity, runs the detector and
span-export tests, and checks both packages' TypeScript declarations.

To test local SDK changes before publishing, run
`npm test -- /path/to/downward/node` from `node/`. The local SDK version must
match the detector's dependency.

## npm releases

Release `@swarm-deploy/downward` first, then this package. The
`node-publish.yml` workflow runs on Git tags matching `node/v*` and requires
the tag to match the version in `node/package.json`. Before publishing, it
installs and tests with the exact SDK version from npm. Stable versions go
to `latest` and prereleases go to `next`.

An npm maintainer must create the package entry before adding a trusted
publisher. To release the first intended version through OIDC, bootstrap
the entry with a separate version so the intended version remains available
for the tag. Configure the GitHub Actions trusted publisher for
`swarm-deploy/downward-otel` with workflow filename `node-publish.yml` and
direct `npm publish` permission. Publish the tagged version within two days
of creating the trust configuration.
[npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/).
