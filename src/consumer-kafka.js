import { Kafka } from 'kafkajs';
import { config } from './config.js';

// Get the consumer group name from the command line argument (e.g., node consumer-kafka.js inventory-cg)
const groupId = process.argv[2] || 'default-cg';

const kafka = new Kafka({
  clientId: `benchmark-consumer-${groupId}`,
  brokers: config.kafka.brokers
});

const consumer = kafka.consumer({ groupId: groupId });

async function run() {
  await consumer.connect();
  await consumer.subscribe({ topic: config.kafka.topic, fromBeginning: true });

  console.log(`Consumer joined group: ${groupId}`);

  await consumer.run({
    autoCommit: false, // Turn off automatic commits!
    eachMessage: async ({ topic, partition, message, heartbeat }) => {
      const order = JSON.parse(message.value.toString());
      const latency = Date.now() - order.produced_at;
      
      console.log(`[${groupId}] Received Order ${order.order_id} | Partition: ${partition} | Latency: ${latency}ms`);

      // 1. Run business logic here (e.g., save to DB)
      
      // 2. Only commit the offset AFTER the work is successfully done
      const offset = (BigInt(message.offset) + 1n).toString();
      await consumer.commitOffsets([{ topic, partition, offset }]);
    },
  });
}

run().catch(console.error);
