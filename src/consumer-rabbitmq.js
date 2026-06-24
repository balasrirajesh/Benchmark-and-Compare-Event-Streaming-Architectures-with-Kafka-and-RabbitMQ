import amqplib from 'amqplib';
import { config } from './config.js';

const queueName = process.argv[2] || 'inventory-q';
const routingKey = 'order.created';

async function run() {
  const connection = await amqplib.connect(config.rabbitmq.url);
  const channel = await connection.createChannel();

  // 1. Declare the main exchange
  await channel.assertExchange(config.rabbitmq.exchange, 'direct', { durable: true });

  // 2. Declare the Dead Letter Exchange (DLX) & Queue for failed messages
  await channel.assertExchange('dlx-exchange', 'fanout', { durable: true });
  await channel.assertQueue('failed-orders-q', { durable: true });
  await channel.bindQueue('failed-orders-q', 'dlx-exchange', '');

  // 3. Declare our main consumer queue and link it to the DLX
  await channel.assertQueue(queueName, { 
    durable: true,
    deadLetterExchange: 'dlx-exchange'
  });

  // 4. Bind the main queue to the main exchange
  await channel.bindQueue(queueName, config.rabbitmq.exchange, routingKey);

  // 5. Set flow control (Fetch 100 messages at a time)
  await channel.prefetch(100);

  console.log(`RabbitMQ Consumer started on queue: ${queueName}`);

  channel.consume(queueName, (msg) => {
    if (msg !== null) {
      const order = JSON.parse(msg.content.toString());
      const latency = Date.now() - order.produced_at;
      
      console.log(`[${queueName}] Received Order ${order.order_id} | Latency: ${latency}ms`);

      // Simulate a failure: if amount is negative, reject it to the DLX
      if (order.amount < 0) {
        console.error(`Invalid order amount! Sending to DLX...`);
        // NACK parameters: (message, multiple=false, requeue=false)
        channel.nack(msg, false, false); 
      } else {
        // Successfully processed
        channel.ack(msg);
      }
    }
  });
}

run().catch(console.error);
