import mongoose from 'mongoose';

const PortfolioOwnerSchema = new mongoose.Schema({
  owner_name: {
    type: String,
    required: [true, 'Please add owner name'],
    trim: true,
  },
  broker_name: {
    type: String,
    required: [true, 'Please add broker name'],
    trim: true,
  },
  created_by: {
    type: String, // email of the user
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('PortfolioOwner', PortfolioOwnerSchema);
