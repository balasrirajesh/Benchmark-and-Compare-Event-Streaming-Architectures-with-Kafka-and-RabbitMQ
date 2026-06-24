#!/bin/bash
# =============================================================================
# reset-offset.sh — Reset a Kafka consumer group offset using kafka-consumer-groups
#
# Usage:
#   ./scripts/reset-offset.sh <group_id> <topic> <strategy> [value]
#
# Strategies:
#   --to-earliest          Reset to the very first available offset (replay all)
#   --to-latest            Reset to the end (skip all backlog)
#   --shift-by <N>         Shift offset by N messages (use negative to go back)
#
# Examples:
#   ./scripts/reset-offset.sh analytics-consumer-group orders --to-earliest
#   ./scripts/reset-offset.sh inventory-consumer-group orders --to-latest
#   ./scripts/reset-offset.sh notification-consumer-group orders --shift-by -100
# =============================================================================

set -euo pipefail

GROUP_ID="${1:-}"
TOPIC="${2:-}"
STRATEGY="${3:---to-earliest}"
SHIFT_VALUE="${4:-}"

KAFKA_CONTAINER="${KAFKA_CONTAINER:-benchmark-kafka}"
BOOTSTRAP_SERVER="localhost:9092"

# ---------- Validate arguments ----------
if [[ -z "$GROUP_ID" || -z "$TOPIC" ]]; then
  echo "ERROR: Missing required arguments."
  echo ""
  echo "Usage: $0 <group_id> <topic> <strategy> [shift_value]"
  echo ""
  echo "Strategies: --to-earliest | --to-latest | --shift-by <N>"
  echo ""
  echo "Examples:"
  echo "  $0 analytics-consumer-group orders --to-earliest"
  echo "  $0 inventory-consumer-group orders --to-latest"
  echo "  $0 notification-consumer-group orders --shift-by -100"
  exit 1
fi

echo "==> Resetting offsets for group '${GROUP_ID}' on topic '${TOPIC}' (strategy: ${STRATEGY} ${SHIFT_VALUE})"
echo "    NOTE: The consumer group must be INACTIVE (all members stopped) before resetting."
echo ""

# ---------- Build the kafka-consumer-groups command ----------
BASE_CMD="kafka-consumer-groups \
  --bootstrap-server ${BOOTSTRAP_SERVER} \
  --group ${GROUP_ID} \
  --topic ${TOPIC} \
  --reset-offsets \
  --execute"

if [[ "$STRATEGY" == "--shift-by" ]]; then
  if [[ -z "$SHIFT_VALUE" ]]; then
    echo "ERROR: --shift-by requires a numeric value (e.g., -100 or 50)."
    exit 1
  fi
  FULL_CMD="${BASE_CMD} --shift-by ${SHIFT_VALUE}"
else
  FULL_CMD="${BASE_CMD} ${STRATEGY}"
fi

# ---------- Execute inside the Kafka container ----------
docker exec "${KAFKA_CONTAINER}" bash -c "${FULL_CMD}"

echo ""
echo "==> Done. Offsets for group '${GROUP_ID}' have been reset."
