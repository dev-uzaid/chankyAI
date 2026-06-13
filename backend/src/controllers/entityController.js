import User from '../models/User.js';
import PortfolioOwner from '../models/PortfolioOwner.js';
import Stock from '../models/Stock.js';
import MutualFund from '../models/MutualFund.js';
import Portfolio from '../models/Portfolio.js';
import Watchlist from '../models/Watchlist.js';
import StockPending from '../models/StockPending.js';
import HistoricalStockData from '../models/HistoricalStockData.js';
import NseDailyStockData from '../models/NseDailyStockData.js';
import ZerodhaToken from '../models/ZerodhaToken.js';
import ZerodhaInstrument from '../models/ZerodhaInstrument.js';
import HistoricalDataJob from '../models/HistoricalDataJob.js';
import FundHouseReport from '../models/FundHouseReport.js';
import TechnicalAnalysis from '../models/TechnicalAnalysis.js';
import StockAnalysis from '../models/StockAnalysis.js';
import MutualFundAnalysis from '../models/MutualFundAnalysis.js';

const models = {
  User,
  PortfolioOwner,
  Stock,
  MutualFund,
  Portfolio,
  Watchlist,
  StockPending,
  HistoricalStockData,
  NseDailyStockData,
  ZerodhaToken,
  ZerodhaInstrument,
  HistoricalDataJob,
  FundHouseReport,
  TechnicalAnalysis,
  StockAnalysis,
  MutualFundAnalysis,
};

const getModel = (entityName) => {
  const model = models[entityName];
  if (!model) {
    throw new Error(`Entity '${entityName}' not found`);
  }
  return model;
};

// Transform _id to id virtual and convert to plain object
const transformDoc = (doc) => {
  if (!doc) return doc;
  const obj = doc.toObject ? doc.toObject({ virtuals: true }) : doc;
  if (obj._id && !obj.id) {
    obj.id = obj._id.toString();
  }
  return obj;
};

const transformDocs = (docs) => {
  return docs.map(transformDoc);
};

// Map 'id' in query constraints to Mongoose '_id'
const parseQuery = (q) => {
  if (!q) return {};
  const parsed = { ...q };
  
  // Recursively inspect and map id to _id
  const processKeys = (obj) => {
    if (obj && typeof obj === 'object') {
      if (obj.hasOwnProperty('id')) {
        obj._id = obj.id;
        delete obj.id;
      }
      for (const key in obj) {
        if (typeof obj[key] === 'object') {
          processKeys(obj[key]);
        }
      }
    }
  };
  
  processKeys(parsed);
  return parsed;
};

// Enforce write limits: check if entity is admin-only
const isAdminOnlyEntity = (entityName) => {
  const adminOnly = [
    'Stock',
    'MutualFund',
    'TechnicalAnalysis',
    'StockAnalysis',
    'MutualFundAnalysis',
    'ZerodhaToken',
    'ZerodhaInstrument',
    'HistoricalStockData',
    'NseDailyStockData',
    'HistoricalDataJob',
  ];
  return adminOnly.includes(entityName);
};

export const listEntities = async (req, res, next) => {
  try {
    const { entityName } = req.params;
    const Model = getModel(entityName);

    const filters = {};
    // Row Level Security: Non-admin users are restricted to their own created items if model has created_by
    if (req.user && req.user.role !== 'admin' && Model.schema.path('created_by')) {
      filters.created_by = req.user.email;
    }

    let query = Model.find(filters);

    // Sorting
    if (req.query.sortBy) {
      const field = req.query.sortBy.startsWith('-') ? req.query.sortBy.slice(1) : req.query.sortBy;
      const order = req.query.sortBy.startsWith('-') ? -1 : 1;
      query = query.sort({ [field]: order });
    } else if (Model.schema.path('createdAt')) {
      query = query.sort({ createdAt: -1 });
    } else if (Model.schema.path('created_date')) {
      query = query.sort({ created_date: -1 });
    }

    // Limit
    if (req.query.limit) {
      const limit = parseInt(req.query.limit, 10);
      if (!isNaN(limit)) {
        query = query.limit(limit);
      }
    }

    const docs = await query;
    res.json(transformDocs(docs));
  } catch (error) {
    res.statusCode = error.message.includes('not found') ? 404 : 400;
    next(error);
  }
};

export const filterEntities = async (req, res, next) => {
  try {
    const { entityName } = req.params;
    const { query: queryBody, sortBy, limit } = req.body;
    const Model = getModel(entityName);

    const filters = parseQuery(queryBody);
    
    // Row Level Security
    if (req.user && req.user.role !== 'admin' && Model.schema.path('created_by')) {
      filters.created_by = req.user.email;
    }

    let query = Model.find(filters);

    // Sorting
    if (sortBy) {
      const field = sortBy.startsWith('-') ? sortBy.slice(1) : sortBy;
      const order = sortBy.startsWith('-') ? -1 : 1;
      query = query.sort({ [field]: order });
    } else if (Model.schema.path('createdAt')) {
      query = query.sort({ createdAt: -1 });
    } else if (Model.schema.path('created_date')) {
      query = query.sort({ created_date: -1 });
    }

    // Limit
    if (limit) {
      const parsedLimit = parseInt(limit, 10);
      if (!isNaN(parsedLimit)) {
        query = query.limit(parsedLimit);
      }
    }

    const docs = await query;
    res.json(transformDocs(docs));
  } catch (error) {
    res.statusCode = error.message.includes('not found') ? 404 : 400;
    next(error);
  }
};

export const createEntity = async (req, res, next) => {
  try {
    const { entityName } = req.params;
    const Model = getModel(entityName);

    // RBAC: Check if entity requires admin role to write
    if (isAdminOnlyEntity(entityName) && (!req.user || req.user.role !== 'admin')) {
      return res.status(403).json({ error: `Not authorized to write to ${entityName}` });
    }

    const data = { ...req.body };
    
    // Inject owner email if model has created_by field and user is not admin
    if (Model.schema.path('created_by') && req.user) {
      data.created_by = req.user.email;
    }

    const doc = new Model(data);
    await doc.save();
    res.status(201).json(transformDoc(doc));
  } catch (error) {
    res.statusCode = error.message.includes('not found') ? 404 : 400;
    next(error);
  }
};

export const updateEntity = async (req, res, next) => {
  try {
    const { entityName, id } = req.params;
    const Model = getModel(entityName);

    // Check if item exists
    const item = await Model.findById(id);
    if (!item) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    // RBAC: Check if admin entity
    if (isAdminOnlyEntity(entityName) && (!req.user || req.user.role !== 'admin')) {
      return res.status(403).json({ error: `Not authorized to write to ${entityName}` });
    }

    // RLS: Check if owner of item
    if (req.user && req.user.role !== 'admin' && item.created_by && item.created_by !== req.user.email) {
      return res.status(403).json({ error: 'Not authorized to modify this resource' });
    }

    const data = { ...req.body };
    // Prevent modifying ownership
    delete data.created_by;

    const updated = await Model.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    });

    res.json(transformDoc(updated));
  } catch (error) {
    res.statusCode = error.message.includes('not found') ? 404 : 400;
    next(error);
  }
};

export const deleteEntity = async (req, res, next) => {
  try {
    const { entityName, id } = req.params;
    const Model = getModel(entityName);

    // Check if item exists
    const item = await Model.findById(id);
    if (!item) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    // RBAC: Check if admin entity
    if (isAdminOnlyEntity(entityName) && (!req.user || req.user.role !== 'admin')) {
      return res.status(403).json({ error: `Not authorized to write to ${entityName}` });
    }

    // RLS: Check if owner of item
    if (req.user && req.user.role !== 'admin' && item.created_by && item.created_by !== req.user.email) {
      return res.status(403).json({ error: 'Not authorized to delete this resource' });
    }

    await Model.findByIdAndDelete(id);
    res.json({ success: true, message: `${entityName} deleted successfully` });
  } catch (error) {
    res.statusCode = error.message.includes('not found') ? 404 : 400;
    next(error);
  }
};
