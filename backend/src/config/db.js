import mongoose from 'mongoose';

const connectDB = async () => {
  const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/portfolio_intelligence';
  try {
    const conn = await mongoose.connect(dbUri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.log(`Local MongoDB connection failed: ${error.message}`);
    console.log('Attempting to start in-memory MongoDB database for development...');
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create({
        binary: {
          version: '4.4.25', // Meets Node driver requirement (>= 4.2) and is smaller than 8.x
        },
      });
      const uri = mongod.getUri();
      const conn = await mongoose.connect(uri);
      console.log(`In-memory MongoDB Connected: ${conn.connection.host}`);
      global.__MONGO_MEMORY_SERVER__ = mongod;
    } catch (memError) {
      console.error(`In-memory MongoDB startup failed: ${memError.message}`);
      console.error(`Database connection failed: ${error.message}`);
      process.exit(1);
    }
  }
};

export default connectDB;
