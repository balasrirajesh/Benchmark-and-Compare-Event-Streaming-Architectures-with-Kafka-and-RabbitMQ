import { Kafka } from 'kafkajs';
import amqplib from 'amqplib';
import { config } from './config.js';

const SERVICE_NAME = 'notification-consumer';

// ---------- Latency percentile helpers ----------
const latencySamples = { kafka: [], rabbitmq: [] };

function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

function printLatencyReport(label, samples) {
  if (samples.length === 0) return;
  console.log(`\n[${SERVICE_NAME}][${label}] Latency Report (${samples.length} samples)`);
  console.log(`  p50 : ${percentile(samples, 50).toFixed(2)} ms`);
  console.log(`  p95 : ${percentile(samples, 95).toFixed(2)} ms`);
  console.log(`  p99 : ${percentile(samples, 99).toFixed(2)} ms`);
}

// ---------- Main ----------
async function run() {
  // --- Kafka Setup ---
  const kafka = new Kafka({ clientId: SERVICE_NAME, brokers: config.kafka.brokers });
  const kafkaConsumer = kafka.consumer({ groupId: `${SERVICE_NAME}-group` });
  await kafkaConsumer.connect();
  await kafkaConsumer.subscribe({ topic: config.kafka.topic, fromBeginning: true });

  await kafkaConsumer.run({
    autoCommit: false, // Manual commits only — prevents message loss
    eachMessage: async ({ topic, partition, message }) => {
      const receivedAt = Date.now();
      const contentStr = message.value.toString();
      console.log(`[Kafka] ${SERVICE_NAME} received: ${contentStr}`);

      try {
        const orderEvent = JSON.parse(contentStr);
        // Calculate end-to-end latency
        if (orderEvent.produced_at) {
          const latency = receivedAt - orderEvent.produced_at;
          latencySamples.kafka.push(latency);
          console.log(`[Kafka] ${SERVICE_NAME} | Order: ${orderEvent.order_id} | Partition: ${partition} | Latency: ${latency}ms`);
        }
      } catch (err) {
        // Non-JSON message — skip latency calc
      }

      // Commit offset AFTER successful processing (at-least-once guarantee)
      const offset = (BigInt(message.offset) + 1n).toString();
      await kafkaConsumer.commitOffsets([{ topic, partition, offset }]);
    },
  });

  // --- RabbitMQ Setup ---
  const rabbitConn = await amqplib.connect(config.rabbitmq.url);
  const rabbitChannel = await rabbitConn.createChannel();
  await rabbitChannel.assertExchange(config.rabbitmq.exchange, 'direct', { durable: true });

  const dlxExchange = 'dlx-exchange';
  await rabbitChannel.assertExchange(dlxExchange, 'fanout', { durable: true });
  const dlq = await rabbitChannel.assertQueue('failed-orders-q', { durable: true });
  await rabbitChannel.bindQueue(dlq.queue, dlxExchange, '');

  const q = await rabbitChannel.assertQueue(`${SERVICE_NAME}-queue`, {
    exclusive: false,
    deadLetterExchange: dlxExchange,
  });
  await rabbitChannel.bindQueue(q.queue, config.rabbitmq.exchange, 'order.created');

  rabbitChannel.consume(q.queue, (msg) => {
    if (msg !== null) {
      const receivedAt = Date.now();
      const contentStr = msg.content.toString();
      console.log(`[RabbitMQ] ${SERVICE_NAME} received: ${contentStr}`);
      try {
        const orderEvent = JSON.parse(contentStr);

        // Calculate end-to-end latency
        if (orderEvent.produced_at) {
          const latency = receivedAt - orderEvent.produced_at;
          latencySamples.rabbitmq.push(latency);
          console.log(`[RabbitMQ] ${SERVICE_NAME} | Order: ${orderEvent.order_id} | Latency: ${latency}ms`);
        }

        // Reject negative-amount orders → routes to DLX / failed-orders-q
        if (orderEvent.amount < 0) {
          console.log(`[RabbitMQ] ${SERVICE_NAME} rejecting invalid order (amount < 0).`);
          // requeue=false ensures the message is NOT re-enqueued (prevents infinite loops)
          rabbitChannel.nack(msg, false, false);
          return;
        }
      } catch (err) {
        // Malformed payload — reject without requeue to avoid poison-pill loops
        rabbitChannel.nack(msg, false, false);
        return;
      }
      rabbitChannel.ack(msg);
    }
  });

  console.log(`${SERVICE_NAME} connected and listening to both Kafka and RabbitMQ.`);

  // ---------- Graceful Shutdown ----------
  const shutdown = async (signal) => {
    console.log(`\n[${SERVICE_NAME}] Received ${signal}. Shutting down gracefully...`);
    printLatencyReport('Kafka', latencySamples.kafka);
    printLatencyReport('RabbitMQ', latencySamples.rabbitmq);
    await kafkaConsumer.disconnect();
    await rabbitChannel.close();
    await rabbitConn.close();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

run().catch(console.error);
