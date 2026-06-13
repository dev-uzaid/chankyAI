import mongoose from 'mongoose';

const ZerodhaTokenSchema = new mongoose.Schema({
  access_token: {
    type: String,
    required: true,
  },
  created_date: {
    type: Date,
    default: Date.now,
  },
  token_expiry: {
    type: Date,
  },
});

export default mongoose.model('ZerodhaToken', ZerodhaTokenSchema);
