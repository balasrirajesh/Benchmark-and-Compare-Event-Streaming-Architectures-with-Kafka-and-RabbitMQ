import { Kafka } from 'kafkajs';
import amqplib from 'amqplib';
import { config } from './config.js';

async function run() {
  const kafka = new Kafka({ clientId: 'benchmark-producer-bulk', brokers: config.kafka.brokers });
  // linger.ms=20 batches messages for up to 20ms before flushing — dramatically improves throughput.
  // batch.size=65536 (64KB) allows larger batches per partition, reducing network round-trips.
  const kafkaProducer = kafka.producer({
    'linger.ms': 20,
    'batch.size': 65536,
  });
  await kafkaProducer.connect();
  
  const rabbitConn = await amqplib.connect(config.rabbitmq.url);
  const rabbitChannel = await rabbitConn.createChannel();
  await rabbitChannel.assertExchange(config.rabbitmq.exchange, 'direct', { durable: true });

  const messageCount = parseInt(process.argv[2] || "150");
  const messages = [];
  for (let i = 0; i < messageCount; i++) {
    const orderId = `ORD-${Math.floor(Math.random() * 10000)}-${i}`;
    const orderEvent = {
      order_id: orderId,
      user_id: "USER-123",
      amount: Math.random() > 0.5 ? 150.00 : -50.00,
      produced_at: Date.now() 
    };
    messages.push({ key: orderId, value: JSON.stringify(orderEvent) });
  }

  await kafkaProducer.send({
    topic: config.kafka.topic,
    messages: messages
  });
  
  for (const msg of messages) {
    rabbitChannel.publish(config.rabbitmq.exchange, 'order.created', Buffer.from(msg.value));
  }

  console.log('Published 150 messages successfully.');

  await kafkaProducer.disconnect();
  await rabbitChannel.close();
  await rabbitConn.close();
}
run().catch(console.error);
