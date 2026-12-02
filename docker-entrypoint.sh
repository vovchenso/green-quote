#!/bin/sh
set -e

node dist/scripts/migrate.mjs
node dist/scripts/seed.mjs
exec node server.js
