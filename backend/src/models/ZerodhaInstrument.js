import mongoose from 'mongoose';

const ZerodhaInstrumentSchema = new mongoose.Schema({
  instrument_token: {
    type: Number,
    required: true,
    index: true,
  },
  exchange_token: {
    type: Number,
  },
  tradingsymbol: {
    type: String,
    required: true,
    index: true,
  },
  name: {
    type: String,
    trim: true,
  },
  last_price: {
    type: Number,
  },
  expiry: {
    type: Date,
  },
  strike: {
    type: Number,
  },
  tick_size: {
    type: Number,
  },
  lot_size: {
    type: Number,
  },
  instrument_type: {
    type: String,
  },
  segment: {
    type: String,
  },
  exchange: {
    type: String,
    index: true,
  },
});

export default mongoose.model('ZerodhaInstrument', ZerodhaInstrumentSchema);
