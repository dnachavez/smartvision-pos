import { Sale, Customer } from '../types';

/**
 * Formats receipt data for on-screen display
 * WebUSB printing removed - receipts are displayed on screen only
 */
export const formatReceiptText = (sale: Sale, customer?: Customer | null): string => {
  let text = '';

  // Header
  text += '════════════════════════════════\n';
  text += '        SmartVision POS\n';
  text += '        Main Branch\n';
  text += '    123 AI Street, Tech City\n';
  text += '════════════════════════════════\n';
  text += '\n';
  
  // Metadata
  text += `Date: ${new Date(sale.date).toLocaleString()}\n`;
  text += `Sale ID: #${sale.id.slice(-6)}\n`;
  if (customer) {
    text += `Customer: ${customer.name}\n`;
  }
  text += '────────────────────────────────\n';
  text += '\n';

  // Items
  sale.items.forEach(item => {
    const total = (item.price * item.quantity).toFixed(2);
    text += `${item.quantity}x ${item.name}\n`;
    text += `    $${total}\n`;
  });
  
  text += '────────────────────────────────\n';
  text += '\n';
  
  // Financial Breakdown
  text += `Subtotal:        $${sale.subtotal.toFixed(2)}\n`;
  if (sale.discount > 0) {
    text += `Discount:        -$${sale.discount.toFixed(2)}\n`;
  }
  text += `Tax:             $${sale.tax.toFixed(2)}\n`;
  text += '────────────────────────────────\n';
  text += `TOTAL:           $${sale.total.toFixed(2)}\n`;
  text += '\n';
  
  // Payments
  text += 'Payment Methods:\n';
  sale.payments.forEach(p => {
     text += `  ${p.method.toUpperCase().replace('_', ' ')}: $${p.amount.toFixed(2)}\n`; 
  });

  // Footer
  text += '\n';
  text += '════════════════════════════════\n';
  text += '   Thank you for shopping!\n';
  text += '  Keep this receipt for returns.\n';
  text += '════════════════════════════════\n';

  return text;
};

/**
 * Formats Z-Report data for on-screen display
 */
export const formatZReportText = (stats: { total: number, cash: number, card: number, transactions: number, date: string }): string => {
  let text = '';
  text += '════════════════════════════════\n';
  text += '    END OF DAY Z-REPORT\n';
  text += '════════════════════════════════\n';
  text += `Date: ${stats.date}\n`;
  text += '────────────────────────────────\n';
  text += '\n';
  text += `Total Sales:      $${stats.total.toFixed(2)}\n`;
  text += `Transactions:     ${stats.transactions}\n`;
  text += '────────────────────────────────\n';
  text += `Cash Total:       $${stats.cash.toFixed(2)}\n`;
  text += `Card Total:       $${stats.card.toFixed(2)}\n`;
  text += '────────────────────────────────\n';
  text += '\n';
  text += '        End of Report\n';
  text += '════════════════════════════════\n';

  return text;
};

/**
 * Print receipt - displays on screen (WebUSB removed for mobile compatibility)
 */
export const printReceipt = async (sale: Sale, customer?: Customer | null) => {
  // On mobile, receipts are displayed on screen
  // The receipt view component handles the display
  console.log('Receipt formatted for display:', formatReceiptText(sale, customer));
};

/**
 * Print Z-Report - displays on screen
 */
export const printZReport = async (stats: { total: number, cash: number, card: number, transactions: number, date: string }) => {
  // On mobile, reports are displayed on screen
  console.log('Z-Report formatted for display:', formatZReportText(stats));
};