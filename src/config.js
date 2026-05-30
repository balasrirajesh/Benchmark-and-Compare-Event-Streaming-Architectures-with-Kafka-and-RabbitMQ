import dotenv from 'dotenv';
dotenv.config();

export const config = {
  kafka: {
    brokers: (process.env.KAFKA_BOOTSTRAP_SERVERS || 'localhost:9092').split(','),
    topic: process.env.ORDER_TOPIC_NAME || 'orders',
  },
  rabbitmq: {
    url: process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672',
    exchange: process.env.ORDER_EXCHANGE_NAME || 'order-exchange',
  }
};
