/**
 * kafka-throughput-test.js
 * Measures Kafka producer throughput (msgs/sec) for configurable message sizes.
 * Usage: node src/kafka-throughput-test.js <message_size_bytes>
 * Example: node src/kafka-throughput-test.js 1024
 */
import { Kafka } from 'kafkajs';
import { config } from './config.js';

const MESSAGE_COUNT = 5000;
const MESSAGE_SIZE = parseInt(process.argv[2] || '1024'); // bytes

async function run() {
  const kafka = new Kafka({
    clientId: 'kafka-throughput-tester',
    brokers: config.kafka.brokers,
  });

  // Use linger.ms + batch.size to maximise throughput — mirrors producer-bulk.js settings
  const producer = kafka.producer({
    'linger.ms': 20,
    'batch.size': 65536,
  });

  await producer.connect();

  const payload = 'X'.repeat(MESSAGE_SIZE);

  // Build all messages upfront
  const messages = [];
  for (let i = 0; i < MESSAGE_COUNT; i++) {
    messages.push({ key: `bench-${i}`, value: payload });
  }

  console.log(`Kafka Throughput Test — ${MESSAGE_COUNT} messages @ ${MESSAGE_SIZE} bytes each`);

  const start = Date.now();

  // Send in a single batch for maximum throughput
  await producer.send({
    topic: config.kafka.topic,
    messages,
  });

  const end = Date.now();
  const seconds = (end - start) / 1000;
  const throughput = MESSAGE_COUNT / seconds;

  console.log(`Messages : ${MESSAGE_COUNT}`);
  console.log(`Size     : ${MESSAGE_SIZE} bytes`);
  console.log(`Time     : ${seconds.toFixed(3)} sec`);
  console.log(`Throughput: ${throughput.toFixed(2)} msg/sec`);

  await producer.disconnect();
}

run().catch(console.error);
