import express from 'express';
import transactionsRoute from './routes/transactions.js';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();

app.use(cors());

app.use(express.json());

app.use('/transactions', transactionsRoute);

export default app;