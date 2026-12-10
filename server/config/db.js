import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer = null;
let dbMode = 'mongodb';

export function getDbStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    mode: dbMode,
    host: mongoose.connection.host || 'in-memory',
    name: mongoose.connection.name || 'finditai',
  };
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/finditai';

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000,
    });
    dbMode = uri.includes('mongodb+srv') ? 'mongodb-atlas' : 'mongodb-local';
    console.log(`Connected to MongoDB (${dbMode}): ${mongoose.connection.host}`);
    return dbMode;
  } catch (err) {
    console.warn(`Primary MongoDB unavailable (${err.message}). Starting embedded MongoDB instance...`);
    try {
      memoryServer = await MongoMemoryServer.create({
        instance: { dbName: 'finditai' },
      });
      const memUri = memoryServer.getUri();
      await mongoose.connect(memUri);
      dbMode = 'mongodb-memory-server';
      console.log(`Connected to embedded MongoDB (${memUri})`);
      return dbMode;
    } catch (memErr) {
      console.error('Failed to connect to MongoDB or embedded fallback:', memErr);
      throw memErr;
    }
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
  }
}

