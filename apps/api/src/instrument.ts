// Loaded before the app with `node --import ./dist/instrument.js` (P0-21, ADR 15), so Sentry,
// whose tracing runs on OpenTelemetry, can wrap HTTP, Express and Postgres before they load.
// Without SENTRY_DSN nothing is sent anywhere.
import { initSentry } from '@amplify/shared/server';

initSentry('amplify-api');
