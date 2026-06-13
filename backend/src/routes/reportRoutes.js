import express from 'express';
import { protect } from '../middleware/auth.js';
import { generatePortfolioPDF, generateCapitalGainsExcel } from '../services/reportService.js';
import Portfolio from '../models/Portfolio.js';

const router = express.Router();

// Apply authentication to all report operations
router.use(protect);

// Download PDF Portfolio summary
router.get('/portfolio/pdf', async (req, res, next) => {
  try {
    await generatePortfolioPDF(req.user.email, res);
  } catch (error) {
    next(error);
  }
});

// Download Excel Capital Gains statement
router.get('/capital-gains/excel', async (req, res, next) => {
  try {
    await generateCapitalGainsExcel(req.user.email, res);
  } catch (error) {
    next(error);
  }
});

// Download CSV Holdings dump
router.get('/holdings/csv', async (req, res, next) => {
  try {
    const holdings = await Portfolio.find({ created_by: req.user.email });
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=Holdings_${new Date().toISOString().slice(0, 10)}.csv`);

    let csv = 'item_type,ticker_or_code,name,owner_name,quantity,purchase_price,purchase_date,current_value,notes\n';
    
    holdings.forEach((h) => {
      const pDate = h.purchase_date ? h.purchase_date.toISOString().slice(0, 10) : '';
      const notesClean = h.notes ? h.notes.replace(/"/g, '""') : '';
      csv += `"${h.item_type}","${h.ticker_or_code}","${h.name}","${h.owner_name}",${h.quantity},${h.purchase_price},"${pDate}",${h.current_value || 0},"${notesClean}"\n`;
    });

    res.send(csv);
  } catch (error) {
    next(error);
  }
});

export default router;
