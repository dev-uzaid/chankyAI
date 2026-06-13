import mongoose from 'mongoose';

const WatchlistSchema = new mongoose.Schema({
  stock_id: {
    type: String, // Stock ID
    required: true,
    index: true,
  },
  created_by: {
    type: String, // email of the user
    required: true,
    index: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Watchlist', WatchlistSchema);
