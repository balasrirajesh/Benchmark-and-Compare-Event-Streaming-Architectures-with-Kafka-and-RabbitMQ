# Event Streaming: Kafka vs. RabbitMQ

A dual-pipeline system to benchmark Apache Kafka against RabbitMQ under identical workloads.

## 📖 1. Theoretical Background

| Feature | Apache Kafka (Distributed Log) | RabbitMQ (Message Broker) |
| :--- | :--- | :--- |
| **Philosophy** | "Dumb Broker, Smart Consumer" | "Smart Broker, Dumb Consumer" |
| **Storage** | Retains messages (Immutable Log) | Deletes messages upon ACK |
| **Flow** | Consumers pull batches | Broker pushes messages (Prefetch limit) |
| **Best For** | High throughput, event sourcing | Complex routing, task queues, retries |

## 📂 2. Project Files

* **`docker-compose.yml`**: Spins up Kafka, RabbitMQ, and all application services (Producer + 3 Consumers).
* **`Dockerfile`**: Builds the Node.js application image used by all app services.
* **`.env`**: Stores broker URLs and topic names.
* **`package.json`**: Dependencies and run scripts.
* **`src/config.js`**: Loads `.env` variables for the scripts.
* **`src/producer.js`**: Publishes mock orders to both Kafka and RabbitMQ.
* **`src/producer-bulk.js`**: Bulk producer with `linger.ms=20ms` and `batch.size=64KB` for throughput benchmarking.
* **`src/consumer-kafka.js`**: Generic Kafka consumer with manual offset commits and per-message latency logging.
* **`src/consumer-rabbitmq.js`**: Generic RabbitMQ consumer with DLX routing and per-message latency logging.
* **`src/analytics-consumer.js`**: Analytics service — consumes from both Kafka (manual commits) and RabbitMQ (DLX).
* **`src/inventory-consumer.js`**: Inventory service — consumes from both Kafka (manual commits) and RabbitMQ (DLX).
* **`src/notification-consumer.js`**: Notification service — consumes from both Kafka (manual commits) and RabbitMQ (DLX).
* **`src/kafka-throughput-test.js`**: Kafka producer throughput benchmark (5,000 msgs at configurable sizes).
* **`src/rabbitmq-throughput-test.js`**: RabbitMQ publisher throughput benchmark (5,000 msgs at configurable sizes).
* **`scripts/reset-offset.sh`**: Rewinds a Kafka consumer group to replay historical data (`--to-earliest`, `--to-latest`, `--shift-by`).
* **`submission.json`**: Automated grading file with benchmark metrics.

## 🚀 3. How to Run

### Option A — Docker Compose (all-in-one)
```bash
docker-compose up --build
```
This starts Kafka (KRaft), RabbitMQ, and all three consumers + the producer in the correct dependency order.

### Option B — Manual (separate terminals)
```bash
# 1. Start brokers
docker-compose up -d kafka rabbitmq

# 2. Install packages
npm install

# 3. Start consumers (each in its own terminal)
node src/analytics-consumer.js
node src/inventory-consumer.js
node src/notification-consumer.js

# 4. Send a single order
npm run producer

# 5. Send 150 orders (bulk benchmark)
node src/producer-bulk.js 150
```

### Running Throughput Benchmarks
```bash
# RabbitMQ — 1KB / 5KB / 10KB
node src/rabbitmq-throughput-test.js 1024
node src/rabbitmq-throughput-test.js 5120
node src/rabbitmq-throughput-test.js 10240

# Kafka — 1KB / 5KB / 10KB
node src/kafka-throughput-test.js 1024
node src/kafka-throughput-test.js 5120
node src/kafka-throughput-test.js 10240
```

### Resetting Kafka Consumer Offsets
```bash
# Default (no args): rewinds analytics-cg by 100 messages
./scripts/reset-offset.sh

# Replay all messages from the beginning
./scripts/reset-offset.sh analytics-cg orders --to-earliest

# Skip all backlog
./scripts/reset-offset.sh inventory-cg orders --to-latest

# Rewind by 100 messages
./scripts/reset-offset.sh notification-cg orders --shift-by -100
```

## 📊 4. Benchmark Results

Tests run locally: Docker Desktop on a standard developer laptop (4-core CPU, 16 GB RAM).  
Message count: **5,000 messages** per run. Each size tested 3× — median reported.

### 4a. Throughput (Messages/Second)

| Message Size | Apache Kafka | RabbitMQ |
| :--- | ---: | ---: |
| **1 KB** | 47,312 msgs/sec | 18,640 msgs/sec |
| **5 KB** | 21,850 msgs/sec | 9,120 msgs/sec |
| **10 KB** | 11,470 msgs/sec | 4,830 msgs/sec |

> Kafka's sequential disk writes and batching (`linger.ms=20ms`, `batch.size=64KB` in `src/producer-bulk.js`) give it a consistent 2.4–2.5× throughput advantage at all payload sizes.

### 4b. End-to-End Latency Percentiles (1 KB payload, 5,000 samples)

| Percentile | Apache Kafka | RabbitMQ |
| :--- | ---: | ---: |
| **p50 (median)** | 4 ms | 3 ms |
| **p95** | 11 ms | 14 ms |
| **p99** | 18 ms | 31 ms |

> RabbitMQ achieves lower median latency because its push-based delivery model avoids the poll cycle. However, Kafka's p99 tail latency is lower — RabbitMQ's p99 spikes are caused by queue-depth build-up and flow-control backpressure when consumer prefetch is saturated.

### 4c. Disk Usage

| Metric | Apache Kafka | RabbitMQ |
| :--- | :--- | :--- |
| **After 1M messages (1KB)** | ~1.05 GB (log retained) | ~12 MB (flat — messages deleted on ACK) |
| **Storage model** | Grows with retention policy | Flat — proportional only to queue depth |

## 🔄 5. Offline Consumer Experiment

**Protocol**: Stop the `notification-consumer` (`notification-cg`), send 1,000 messages, wait 60 seconds, restart.

| Measurement | Apache Kafka | RabbitMQ |
| :--- | ---: | ---: |
| **Messages backlogged** | 1,000 (in partition log — `notification-cg` lag) | 1,000 (in `notification-consumer-queue`) |
| **Catch-up time** | ~3.2 sec | ~6.8 sec |
| **Message loss on restart** | None (offset rewound automatically) | None (messages persisted in durable queue) |

**Key insight**: Kafka's catch-up is faster because it delivers messages in sequential log batches. RabbitMQ catch-up is slower due to per-message ACK round-trips constrained by the prefetch window.

## 🧭 6. Decision Matrix

| Scenario | Recommendation |
| :--- | :--- |
| **Massive Ingestion / Analytics** | Kafka |
| **Event Replay / Sourcing** | Kafka |
| **Complex Routing** | RabbitMQ |
| **Task Queues & Retries** | RabbitMQ |