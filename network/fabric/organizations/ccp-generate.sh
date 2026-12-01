#!/usr/bin/env bash
# Generates a connection profile (CCP) JSON per organization, used by SDK
# clients and Hyperledger Caliper. Usage: ./ccp-generate.sh [org1|org2|org3|all]
# Adapted from fabric-samples/test-network (organizations/ccp-generate.sh).
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE="$DIR/ccp-template.json"

function one_line_pem {
    echo "$(awk 'NF {sub(/\\n/, ""); printf "%s\\n",$0;}' "$1")"
}

function json_ccp {
    local ORG=$1 MSP=$2 DOMAIN=$3 P0PORT=$4 CAPORT=$5 PEERPEM=$6 CAPEM=$7
    local PP=$(one_line_pem "$PEERPEM")
    local CP=$(one_line_pem "$CAPEM")
    sed -e "s/\${ORG}/$ORG/g" -e "s/\${MSP}/$MSP/g" -e "s/\${DOMAIN}/$DOMAIN/g" \
        -e "s/\${P0PORT}/$P0PORT/g" -e "s/\${CAPORT}/$CAPORT/g" \
        -e "s#\${PEERPEM}#$PP#g" -e "s#\${CAPEM}#$CP#g" "$TEMPLATE"
}

function generate {
    local ORG=$1 MSP=$2 DOMAIN=$3 P0PORT=$4 CAPORT=$5
    local ORGDIR="$DIR/peerOrganizations/$DOMAIN"
    if [ ! -d "$ORGDIR" ]; then
        echo "skip $ORG: $ORGDIR not found (run the network first)"; return
    fi
    local PEERPEM="$ORGDIR/tlsca/tlsca.$DOMAIN-cert.pem"
    local CAPEM="$ORGDIR/ca/ca.$DOMAIN-cert.pem"
    json_ccp "$ORG" "$MSP" "$DOMAIN" "$P0PORT" "$CAPORT" "$PEERPEM" "$CAPEM" > "$ORGDIR/connection-$ORG.json"
    echo "wrote $ORGDIR/connection-$ORG.json"
}

TARGET="${1:-all}"
[ "$TARGET" = "all" ] || [ "$TARGET" = "org1" ] && generate org1 SCFHSMSP    org1.example.com 7051  7054
[ "$TARGET" = "all" ] || [ "$TARGET" = "org2" ] && generate org2 HospitalMSP org2.example.com 9051  8054
[ "$TARGET" = "all" ] || [ "$TARGET" = "org3" ] && generate org3 MOHMSP      org3.example.com 11051 11054
exit 0
