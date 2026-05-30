import amqplib from 'amqplib';
import { config } from './config.js';

const MESSAGE_COUNT = 5000;
const MESSAGE_SIZE = parseInt(process.argv[2] || "1024");

async function run() {
  const conn = await amqplib.connect(config.rabbitmq.url);
  const channel = await conn.createChannel();

  await channel.assertExchange(
    config.rabbitmq.exchange,
    'direct',
    { durable: true }
  );

  const payload = "X".repeat(MESSAGE_SIZE);

  const start = Date.now();

  for (let i = 0; i < MESSAGE_COUNT; i++) {
    channel.publish(
      config.rabbitmq.exchange,
      'order.created',
      Buffer.from(payload)
    );
  }

  await channel.waitForConfirms?.();

  const end = Date.now();

  const seconds = (end - start) / 1000;
  const throughput = MESSAGE_COUNT / seconds;

  console.log(`Messages: ${MESSAGE_COUNT}`);
  console.log(`Size: ${MESSAGE_SIZE} bytes`);
  console.log(`Time: ${seconds.toFixed(2)} sec`);
  console.log(`Throughput: ${throughput.toFixed(2)} msg/sec`);

  await channel.close();
  await conn.close();
}

run().catch(console.error);
