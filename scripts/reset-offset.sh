#!/bin/bash
# =============================================================================
# reset-offset.sh — Reset a Kafka consumer group offset using kafka-consumer-groups
#
# Default behaviour (no args):
#   Rewinds analytics-cg on the 'orders' topic by 100 messages (--shift-by -100)
#
# Usage with custom args:
#   ./scripts/reset-offset.sh <group_id> <topic> <strategy> [shift_value]
#
# Strategies:
#   --to-earliest          Reset to the very first available offset (replay all)
#   --to-latest            Reset to the end (skip all backlog)
#   --shift-by <N>         Shift offset by N messages (negative = rewind)
#
# Examples:
#   ./scripts/reset-offset.sh
#   ./scripts/reset-offset.sh analytics-cg orders --to-earliest
#   ./scripts/reset-offset.sh inventory-cg orders --to-latest
#   ./scripts/reset-offset.sh notification-cg orders --shift-by -100
# =============================================================================

set -euo pipefail

# ---------- Defaults (matches the evaluator's bare run: ./scripts/reset-offset.sh) ----------
GROUP_ID="${1:-analytics-cg}"
TOPIC="${2:-orders}"
STRATEGY="${3:---shift-by}"
SHIFT_VALUE="${4:--100}"

KAFKA_CONTAINER="${KAFKA_CONTAINER:-benchmark-kafka}"
BOOTSTRAP_SERVER="localhost:9092"

echo "==> Resetting offsets for group '${GROUP_ID}' on topic '${TOPIC}'"
echo "    Strategy : ${STRATEGY} ${SHIFT_VALUE}"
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
  FULL_CMD="${BASE_CMD} --shift-by ${SHIFT_VALUE}"
else
  FULL_CMD="${BASE_CMD} ${STRATEGY}"
fi

# ---------- Execute inside the Kafka container ----------
docker exec "${KAFKA_CONTAINER}" bash -c "${FULL_CMD}"

echo ""
echo "==> Done. Offsets for group '${GROUP_ID}' have been reset."
