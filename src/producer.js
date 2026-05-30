import { Kafka } from 'kafkajs';
import amqplib from 'amqplib';
import { config } from './config.js';

async function run() {
  // --- Kafka Setup ---
  const kafka = new Kafka({ clientId: 'benchmark-producer', brokers: config.kafka.brokers });
  const kafkaProducer = kafka.producer();
  await kafkaProducer.connect();
  
  // --- RabbitMQ Setup ---
  const rabbitConn = await amqplib.connect(config.rabbitmq.url);
  const rabbitChannel = await rabbitConn.createChannel();
  await rabbitChannel.assertExchange(config.rabbitmq.exchange, 'direct', { durable: true });

  console.log('Producer connected to both Kafka and RabbitMQ.');

  // Generate a mock order (50% chance amount is negative to test DLX)
  const orderId = `ORD-${Math.floor(Math.random() * 10000)}`;
  const orderEvent = {
    order_id: orderId,
    user_id: "USER-123",
    amount: Math.random() > 0.5 ? 150.00 : -50.00, // Trigger DLX randomly
    produced_at: Date.now() 
  };
  const payloadStr = JSON.stringify(orderEvent);

  // 1. Publish to Kafka
  await kafkaProducer.send({
    topic: config.kafka.topic,
    messages: [{ key: orderId, value: payloadStr }]
  });
  console.log(`Sent order ${orderId} to Kafka`);

  // 2. Publish to RabbitMQ
  rabbitChannel.publish(config.rabbitmq.exchange, 'order.created', Buffer.from(payloadStr));
  console.log(`Sent order ${orderId} to RabbitMQ`);

  // Cleanup
  await kafkaProducer.disconnect();
  await rabbitChannel.close();
  await rabbitConn.close();
}

run().catch(console.error);
