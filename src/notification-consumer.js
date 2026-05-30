import { Kafka } from 'kafkajs';
import amqplib from 'amqplib';
import { config } from './config.js';

const SERVICE_NAME = 'notification-consumer';

async function run() {
  // --- Kafka Setup ---
  const kafka = new Kafka({ clientId: SERVICE_NAME, brokers: config.kafka.brokers });
  const kafkaConsumer = kafka.consumer({ groupId: `${SERVICE_NAME}-group` });
  await kafkaConsumer.connect();
  await kafkaConsumer.subscribe({ topic: config.kafka.topic, fromBeginning: true });
  
  await kafkaConsumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      console.log(`[Kafka] ${SERVICE_NAME} received: ${message.value.toString()}`);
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
    deadLetterExchange: dlxExchange
  });
  await rabbitChannel.bindQueue(q.queue, config.rabbitmq.exchange, 'order.created');
  
  rabbitChannel.consume(q.queue, (msg) => {
    if (msg !== null) {
      const contentStr = msg.content.toString();
      console.log(`[RabbitMQ] ${SERVICE_NAME} received: ${contentStr}`);
      try {
        const orderEvent = JSON.parse(contentStr);
        if (orderEvent.amount < 0) {
          console.log(`[RabbitMQ] ${SERVICE_NAME} rejecting invalid order (amount < 0).`);
          rabbitChannel.nack(msg, false, false);
          return;
        }
      } catch (err) {
        // Ignored
      }
      rabbitChannel.ack(msg);
    }
  });

  console.log(`${SERVICE_NAME} connected and listening to both Kafka and RabbitMQ.`);
}

run().catch(console.error);
