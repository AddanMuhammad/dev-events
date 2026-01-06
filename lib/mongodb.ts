import mongoose from "mongoose";

/**
 * Global cache for Mongoose connection to prevent multiple connections in development.
 * This is necessary because Next.js hot reloading can cause multiple connections.
 */
declare global {
  var mongoose: {
    conn: mongoose.Connection | null;
    promise: Promise<mongoose.Connection> | null;
  };
}

/**
 * Cached connection object to reuse across requests.
 */
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

/**
 * Connects to MongoDB using Mongoose with proper caching.
 * Returns the Mongoose connection instance.
 * @returns Promise<mongoose.Connection> - The database connection
 * @throws Error if MONGODB_URI is not defined
 */
async function connectToDatabase(): Promise<mongoose.Connection> {
  // Return cached connection if it exists
  if (cached.conn) {
    return cached.conn;
  }

  // Throw error if MongoDB URI is not provided
  if (!process.env.MONGODB_URI) {
    throw new Error(
      "Please define the MONGODB_URI environment variable inside .env.local"
    );
  }

  // Create a new connection promise if one doesn't exist
  if (!cached.promise) {
    const opts: mongoose.ConnectOptions = {
      bufferCommands: false, // Disable mongoose buffering
      maxPoolSize: 10, // Maintain up to 10 socket connections
      serverSelectionTimeoutMS: 5000, // Keep trying to send operations for 5 seconds
      socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
    };

    cached.promise = mongoose
      .connect(process.env.MONGODB_URI, opts)
      .then(() => {
        return mongoose.connection;
      });
  }

  // Await the connection promise and cache the result
  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null; // Reset promise on failure to allow retry
    throw error;
  }

  return cached.conn;
}

export default connectToDatabase;
