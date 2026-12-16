#!/usr/bin/env bash
# Regenerates @avdan/types from the FastAPI OpenAPI spec.
# FastAPI must be running before this script (localhost:8000, or set SPEC_URL).

set -e

SPEC_URL="${SPEC_URL:-http://localhost:8000/openapi.json}"
SPEC_FILE="$(mktemp)"
OUTPUT="packages/types/src/generated.ts"

echo "Fetching OpenAPI spec from $SPEC_URL..."
curl -f "$SPEC_URL" -o "$SPEC_FILE" || {
  echo "ERROR: Could not fetch OpenAPI spec. Is the FastAPI server running?"
  exit 1
}

echo "Generating TypeScript types..."
pnpm dlx openapi-typescript "$SPEC_FILE" -o "$OUTPUT"

echo "Types written to $OUTPUT"
echo "Done. Commit packages/types/src/generated.ts to git."
