# Production hosting readiness

## Current status: do not expose publicly

The current standalone server is a local-account prototype, not a production-ready public service. `scripts/standalone-server.mjs` explicitly identifies it as local-only, binds to `127.0.0.1`, and notes that email verification and account recovery are pending. A hosting manifest alone would not make public deployment safe or usable, so this repository intentionally does not include a public deployment configuration.

## Required before public launch

- Replace or production-harden standalone authentication: verify email ownership, secure account recovery, and review session lifecycle and abuse controls.
- Choose the production identity and database architecture. The current server stores accounts and application data in a local SQLite database; hosting must provide durable storage, backups, restore testing, and a migration plan.
- Define the trusted HTTPS/reverse-proxy and public-origin configuration. Validate origin checks and cookie security end-to-end through the selected host before accepting real accounts.
- Configure and test production email delivery, including verified sender identity, domain restrictions where required, and recovery/verification templates.
- Set and document production secrets and operational settings. Never commit credentials or real user data.
- Add deployment-specific health checks, monitoring, log handling, incident response, and a tested rollback procedure.
- Run the automated tests and a security review against the final deployment architecture before opening access to students.

## Local verification

The repository's documented local workflow is `npm ci`, `npm run build`, `npm test`, and `npm start`. The standalone server is intended for local use; its default address is `http://127.0.0.1:3001/`. Do not make it publicly reachable by changing the bind address or placing it behind a public reverse proxy until the launch requirements above have been addressed.

## Deployment decision

Once the production identity, database, and hosting provider are selected, add provider-specific configuration in a separate change and test it against those systems. Until then, a provider-specific deployment file would imply a production readiness this application does not currently have.
