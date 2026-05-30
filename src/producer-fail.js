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

  const orderId = `ORD-FAIL-1`;
  const orderEvent = {
    order_id: orderId,
    user_id: "USER-123",
    amount: -50.00, // Explicitly negative to trigger DLQ
    produced_at: Date.now() 
  };
  const payloadStr = JSON.stringify(orderEvent);

  // Publish to Kafka
  await kafkaProducer.send({
    topic: config.kafka.topic,
    messages: [{ key: orderId, value: payloadStr }]
  });

  // Publish to RabbitMQ
  rabbitChannel.publish(config.rabbitmq.exchange, 'order.created', Buffer.from(payloadStr));
  console.log(`Sent explicitly failing order ${orderId} (amount: -50) to Kafka and RabbitMQ`);

  await kafkaProducer.disconnect();
  await rabbitChannel.close();
  await rabbitConn.close();
}

run().catch(console.error);
