import mongoose from 'mongoose';
import { logger } from './logger';

// Register connection listeners once at module load (not on every connectDatabase
// call) to avoid duplicate handlers / MaxListeners warnings across reconnects.
mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB error'));
mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri);
}
