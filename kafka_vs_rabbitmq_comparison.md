# Apache Kafka vs. RabbitMQ: Dual-Pipeline System & Benchmarking Guide

This document outlines the architecture, design patterns, and benchmarking protocols for comparing Apache Kafka and RabbitMQ within a dual-pipeline order processing system.

---

## 1. System Architecture

The following diagram illustrates the dual-pipeline order processing system, mapping how events flow from a shared producer through Kafka and RabbitMQ to their respective consumers.

```mermaid
graph TD
    subgraph Shared
        P["Order Producer"]
    end

    subgraph "Apache Kafka Cluster"
        KT["Topic: orders"]
        KP0["Partition 0"]
        KP1["Partition 1"]
        KP2["Partition 2"]
        KT --> KP0
        KT --> KP1
        KT --> KP2
    end

    subgraph "RabbitMQ Cluster"
        RE["Exchange: order-exchange (direct)"]
        RQ_I["Queue: inventory-q"]
        RQ_N["Queue: notification-q"]
        RQ_A["Queue: analytics-q"]
        RE -- "order.created" --> RQ_I
        RE -- "order.created" --> RQ_N
        RE -- "order.created" --> RQ_A
    end

    subgraph Consumers
        IS["Inventory Service"]
        NS["Notification Service"]
        AS["Analytics Service"]
    end

    %% Connections
    P -- "Write (order_id key)" --> KT
    P -- "Publish" --> RE

    KP0 --> IS
    KP1 --> NS
    KP2 --> AS

    RQ_I --> IS
    RQ_N --> NS
    RQ_A --> AS
```

---

## 2. Core Architectural Concepts

| Dimension | Apache Kafka | RabbitMQ |
| :--- | :--- | :--- |
| **Storage Model** | **Append-Only Commit Log**: Message is persisted on disk according to log retention policies. Read operations are non-destructive. | **Transient Message Queue**: Message is temporary. Once read and acknowledged, it is deleted from the queue. |
| **Consumption Model** | **Pull-Based**: Consumers poll the broker for batches of messages and manage their own position (offsets). | **Push-Based**: Broker pushes messages to consumers. Flow control is managed via consumer prefetch configuration. |
| **Scalability Unit** | **Partitions**: Distributed across cluster nodes. Order is strictly guaranteed within a single partition. | **Queues**: Distributed across nodes. Messages are routed from exchanges to bound queues. |
| **Error Handling** | **Offset Offsets**: Re-reads are handled by resetting consumer group offsets back to previous positions. | **DLX (Dead Letter Exchange)**: Messages rejected (`NACK` with `requeue=false`) are automatically routed to a dead-letter queue. |

---

## 3. Pipeline Implementations

### A. The Apache Kafka Pipeline

#### Log Partitioning Strategy
- Messages are published to the `orders` topic.
- The `order_id` is passed as the message key. Kafka's default partitioner hashes this key to assign it to a partition, ensuring that all operations on a specific order are processed in-order by a single consumer.

#### At-Least-Once Processing (Manual Commits)
- Disable automatic commits (`enable.auto.commit = false`).
- A message batch is fetched, processed, and offset commits (`commitSync` or `commitAsync`) are invoked **only** after successful database persistence or business logic execution.

> [!CAUTION]
> If manual commit fails or is skipped due to an error, the consumer group will re-read the uncommitted messages, potentially leading to duplicate processing. Ensure your downstream consumers are idempotent.

#### Offset Resetting Utility
Kafka allows you to rewind consumer offsets to re-process data (e.g., after fixing a bug).
```bash
kafka-consumer-groups --bootstrap-server localhost:9092 \
  --group analytics-cg \
  --reset-offsets \
  --shift-by -100 \
  --execute \
  --topic orders
```

---

### B. The RabbitMQ Pipeline

#### Routing Topology
- **Exchange**: `order-exchange` (Type: `direct`).
- **Queues**: `inventory-q`, `notification-q`, `analytics-q`.
- **Bindings**: All three queues bind to `order-exchange` using the routing key `order.created`. The exchange duplicates and delivers the message to all three queues.

#### Dead Letter Exchange (DLX) Configuration
To handle malformed messages (e.g., negative order amounts):
1. Declare a fanout exchange: `dlx-exchange`.
2. Bind a queue: `failed-orders-q` to `dlx-exchange`.
3. Configure target queues with argument: `x-dead-letter-exchange: dlx-exchange`.
4. In consumer code, reject bad messages:
   ```javascript
   channel.nack(message, false, false); // multiple = false, requeue = false
   ```

---

## 4. Benchmarking Protocols

### Metric 1: Throughput (Messages/Second)
Stress testing to compare ingestion and processing performance:
- **Kafka**: Use `kafka-producer-perf-test.sh` with varying payload sizes (1KB, 5KB, 10KB). Benchmark the performance gain when optimizing `batch.size` (e.g. 64KB) and `linger.ms` (e.g. 20ms).
- **RabbitMQ**: Use the `rabbitmq-perf-test` tool. Compare performance impact as you vary consumer `prefetch` counts from 1 (slow, network-bound) up to 100 or 500 (batch pushing).

### Metric 2: End-to-End Latency
Measure transit duration from producer dispatch to consumer arrival:
1. **Timestamping**: The producer injects a high-precision nanosecond epoch timestamp `produced_at` in the payload.
2. **Receiving**: The consumer captures a `received_at` timestamp.
3. **Calculation**: `Latency = received_at - produced_at`.
4. **Aggregation**: Collect 5,000 samples and plot/tabulate the **p50**, **p95**, and **p99** latencies.

> [!NOTE]
> Look out for the tail latency (**p99**). A high p99 indicates jitter, which in RabbitMQ is often caused by queuing delays, and in Kafka can be caused by partition rebalancing or broker I/O pauses.

### Metric 3: Failure Recovery (Offline Consumer Experiment)
Measure the system’s ability to buffer spikes:
1. Disable a consumer group/queue consumer (e.g. `notification` consumer) in both systems.
2. Send 1,000 messages to create a backlog.
3. Keep the consumer offline for 60 seconds.
4. Restart the consumer and log the time required for Kafka Lag and RabbitMQ Queue Depth to return to zero.

---

## 5. Architectural Decision Matrix

Use the following matrix to select the appropriate tool for your business needs:

```mermaid
graph TD
    A["What is the primary requirement?"]
    A -->|Scale throughput & replay old events| B["Choose Apache Kafka"]
    A -->|Flexible routing & worker queues| C["Choose RabbitMQ"]
    
    B --> B1["Use Cases: Log aggregation, event sourcing, streaming analytics"]
    C --> C1["Use Cases: Microservice RPC, task queues, order dispatching with complex routing"]
```

- **Use Apache Kafka if**:
  - You require event replayability (event sourcing).
  - You need to perform analytics or windowed aggregations over streams of data.
  - Throughput requirements scale to millions of messages per second.
- **Use RabbitMQ if**:
  - You need complex routing (e.g., topic patterns, headers matching).
  - You require fine-grained, per-message routing, retries, and manual acknowledgments.
  - You need ephemeral worker queues with low latency and immediate consumption.
