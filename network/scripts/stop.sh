#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FABRIC="${FABRIC_NETWORK_DIR:-$ROOT/network/fabric}"
IPFS_COMPOSE="$ROOT/network/ipfs/compose-ipfs.yaml"

if [ ! -d "$FABRIC" ]; then
    echo "ERROR: Fabric network directory not found: $FABRIC"
    exit 1
fi

# Docker socket: honour DOCKER_HOST (Linux default /var/run/docker.sock,
# Docker Desktop on macOS usually ~/.docker/run/docker.sock).
SOCK="${DOCKER_HOST:-/var/run/docker.sock}"
export DOCKER_SOCK="${SOCK##unix://}"

echo "Stopping Hyperledger Fabric containers..."

cd "$FABRIC"

docker compose \
  -f compose/compose-test-net.yaml \
  -f compose/docker/docker-compose-test-net.yaml \
  -f addOrg3/compose/compose-org3.yaml \
  -f addOrg3/compose/docker/docker-compose-org3.yaml \
  stop

if [ -f "$IPFS_COMPOSE" ]; then
    echo "Stopping IPFS node..."
    docker compose -f "$IPFS_COMPOSE" stop
fi

echo "Containers stopped. Ledger and IPFS volumes preserved."
