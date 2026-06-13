import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { protect } from '../middleware/auth.js';
import {
  handleZerodhaAuthCallback,
  handleZerodhaData,
  handleGetAllWatchlistStocks,
  handleFetchHistoricalData,
  handleProcessHistoricalDataJob,
  handlePerformTechnicalAnalysis,
  handleFetchZerodhaInstruments,
  handleBulkUploadPortfolioStocks,
  handleProcessNseCsv,
  handleBulkUpdateBseTickers,
  handleSearchFundHouseReports,
  handleUploadFundHouseReport,
  handleGetHistoricalPortfolioValue,
} from '../controllers/functionController.js';

// Setup file upload destination directory
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `report_${Date.now()}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF reports are allowed'), false);
    }
  },
});

const router = express.Router();

router.use(protect);

router.post('/zerodha_auth_callback', handleZerodhaAuthCallback);
router.post('/zerodha_data', handleZerodhaData);
router.post('/getAllWatchlistStocks', handleGetAllWatchlistStocks);
router.post('/fetchHistoricalData', handleFetchHistoricalData);
router.post('/processHistoricalDataJob', handleProcessHistoricalDataJob);
router.post('/performTechnicalAnalysis', handlePerformTechnicalAnalysis);
router.post('/fetchZerodhaInstruments', handleFetchZerodhaInstruments);
router.post('/bulkUploadPortfolioStocks', handleBulkUploadPortfolioStocks);
router.post('/processNseCsv', handleProcessNseCsv);
router.post('/bulkUpdateBseTickers', handleBulkUpdateBseTickers);
router.post('/searchFundHouseReports', handleSearchFundHouseReports);
router.post('/getHistoricalPortfolioValue', handleGetHistoricalPortfolioValue);

// Upload endpoint with Multer parser
router.post('/uploadFundHouseReport', upload.single('file'), handleUploadFundHouseReport);

export default router;
