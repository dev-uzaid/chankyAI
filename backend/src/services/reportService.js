import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import Portfolio from '../models/Portfolio.js';

// Generate PDF Portfolio Report
export const generatePortfolioPDF = async (userEmail, res) => {
  const holdings = await Portfolio.find({ created_by: userEmail });

  const doc = new PDFDocument({ margin: 50 });

  // Stream PDF directly to client response
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=Portfolio_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  doc.pipe(res);

  // Cover Page / Header
  doc.fontSize(22).fillColor('#1e1b4b').text('ChanakyAI Portfolio Intelligence', { align: 'center' });
  doc.fontSize(12).fillColor('#64748b').text('Platform Report', { align: 'center' }).moveDown(1.5);

  doc.strokeColor('#cbd5e1').lineWidth(1).moveTo(50, doc.y).lineTo(562, doc.y).stroke().moveDown(1.5);

  // Client info
  doc.fontSize(10).fillColor('#334155').text(`Prepared For: ${userEmail}`);
  doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`).moveDown(1.5);

  // Calculations
  let totalInvestment = 0;
  let totalCurrentValue = 0;
  holdings.forEach((h) => {
    totalInvestment += h.quantity * h.purchase_price;
    totalCurrentValue += h.current_value || (h.quantity * h.purchase_price);
  });
  const totalPL = totalCurrentValue - totalInvestment;
  const plPercent = totalInvestment > 0 ? (totalPL / totalInvestment) * 100 : 0;

  // Highlights Card
  doc.rect(50, doc.y, 512, 85).fill('#f8fafc');
  doc.fillColor('#0f172a');
  doc.fontSize(11).text('Portfolio Summary', 65, doc.y + 10, { bold: true });
  
  doc.fontSize(9).fillColor('#475569');
  doc.text(`Total Holdings: ${holdings.length}`, 65, doc.y + 20);
  doc.text(`Total Investment: INR ${totalInvestment.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 65, doc.y + 32);
  doc.text(`Current Market Value: INR ${totalCurrentValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 65, doc.y + 44);

  const plColor = totalPL >= 0 ? '#16a34a' : '#dc2626';
  doc.fillColor(plColor);
  doc.text(`Net Return (P/L): INR ${totalPL.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (${plPercent.toFixed(2)}%)`, 65, doc.y + 56);
  
  doc.y += 45; // move cursor below rect
  doc.moveDown(2.5);

  // Holdings Table Header
  const tableTop = doc.y;
  doc.fillColor('#1e293b').fontSize(10);
  doc.text('Ticker / Code', 55, tableTop, { bold: true });
  doc.text('Owner', 150, tableTop, { bold: true });
  doc.text('Type', 210, tableTop, { bold: true });
  doc.text('Qty', 270, tableTop, { bold: true });
  doc.text('Buy Price', 330, tableTop, { bold: true });
  doc.text('Current Value', 410, tableTop, { bold: true });
  doc.text('P/L (%)', 490, tableTop, { bold: true });

  doc.strokeColor('#cbd5e1').lineWidth(1).moveTo(50, tableTop + 15).lineTo(562, tableTop + 15).stroke();

  let y = tableTop + 25;
  doc.fontSize(9).fillColor('#475569');

  // Rows
  holdings.forEach((h) => {
    // Add page if table runs too long
    if (y > 700) {
      doc.addPage();
      y = 50;
    }

    const itemInvestment = h.quantity * h.purchase_price;
    const itemCurrent = h.current_value || itemInvestment;
    const itemPL = itemCurrent - itemInvestment;
    const itemPLPct = itemInvestment > 0 ? (itemPL / itemInvestment) * 100 : 0;

    doc.text(h.ticker_or_code, 55, y);
    doc.text(h.owner_name, 150, y, { width: 55, height: 12, ellipsis: true });
    doc.text(h.item_type === 'stock' ? 'Stock' : 'MF', 210, y);
    doc.text(h.quantity.toString(), 270, y);
    doc.text(`INR ${h.purchase_price.toFixed(1)}`, 330, y);
    doc.text(`INR ${itemCurrent.toFixed(1)}`, 410, y);
    
    doc.fillColor(itemPL >= 0 ? '#16a34a' : '#dc2626');
    doc.text(`${itemPL >= 0 ? '+' : ''}${itemPLPct.toFixed(1)}%`, 490, y);
    doc.fillColor('#475569'); // reset

    y += 20;
  });

  doc.end();
};

// Generate Excel Capital Gains / Tax Report
export const generateCapitalGainsExcel = async (userEmail, res) => {
  const holdings = await Portfolio.find({ created_by: userEmail });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Capital Gains & Holdings');

  // Style helper
  const borderStyle = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  };

  // Header rows
  sheet.mergeCells('A1:J1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'ChanakyAI - Capital Gains & Tax Report';
  titleCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '1E1B4B' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(1).height = 40;

  // Info row
  sheet.addRow([]);
  sheet.addRow([`User: ${userEmail}`, '', '', '', `Export Date: ${new Date().toLocaleDateString('en-IN')}`]);
  sheet.addRow([]);

  // Table Column Headers
  const headerRow = sheet.addRow([
    'Type',
    'Ticker / Code',
    'Name',
    'Owner',
    'Quantity',
    'Purchase Price',
    'Total Cost',
    'Current Price',
    'Market Value',
    'Estimated Gains',
  ]);

  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '4F46E5' } };
    cell.border = borderStyle;
    cell.alignment = { horizontal: 'center' };
  });

  // Populate data
  holdings.forEach((h) => {
    const cost = h.quantity * h.purchase_price;
    const value = h.current_value || cost;
    const gains = value - cost;
    const currentPrice = h.quantity > 0 ? (value / h.quantity) : 0;

    const row = sheet.addRow([
      h.item_type.toUpperCase(),
      h.ticker_or_code,
      h.name,
      h.owner_name,
      h.quantity,
      h.purchase_price,
      cost,
      currentPrice,
      value,
      gains,
    ]);

    row.eachCell((cell) => {
      cell.border = borderStyle;
    });

    // Formatting currency cells
    row.getCell(6).numFmt = '₹#,##0.00';
    row.getCell(7).numFmt = '₹#,##0.00';
    row.getCell(8).numFmt = '₹#,##0.00';
    row.getCell(9).numFmt = '₹#,##0.00';
    row.getCell(10).numFmt = '₹#,##0.00';
  });

  // Total summary row
  const rowCount = holdings.length;
  const startRow = 6;
  const endRow = startRow + rowCount - 1;

  if (rowCount > 0) {
    sheet.addRow([]);
    const summaryRow = sheet.addRow([
      'TOTALS',
      '',
      '',
      '',
      '',
      '',
      { formula: `=SUM(G${startRow}:G${endRow})` },
      '',
      { formula: `=SUM(I${startRow}:I${endRow})` },
      { formula: `=SUM(J${startRow}:J${endRow})` },
    ]);

    summaryRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.border = borderStyle;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
    });

    summaryRow.getCell(7).numFmt = '₹#,##0.00';
    summaryRow.getCell(9).numFmt = '₹#,##0.00';
    summaryRow.getCell(10).numFmt = '₹#,##0.00';
  }

  // Adjust column widths
  sheet.columns.forEach((column) => {
    let maxLen = 0;
    column.eachCell({ includeEmpty: true }, (cell) => {
      const value = cell.value ? String(cell.value) : '';
      if (value.length > maxLen) maxLen = value.length;
    });
    column.width = Math.max(maxLen + 4, 12);
  });

  // Write file to res stream
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=Capital_Gains_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);

  await workbook.xlsx.write(res);
  res.end();
};
