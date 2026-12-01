#!/usr/bin/env bash
# Connection profile for Org3 (MOHMSP); delegates to the shared generator.
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec "$DIR/../organizations/ccp-generate.sh" org3
