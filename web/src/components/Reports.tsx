import React, { useState } from 'react';
import { Sale, Product } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, AlertTriangle, Package, DollarSign, Download, FileText, BarChart2, CheckCircle, X, Printer } from 'lucide-react';
import { printZReport } from '../services/printerService';

interface ReportsProps {
  sales: Sale[];
  products: Product[];
}

export const Reports: React.FC<ReportsProps> = ({ sales, products }) => {
  const [showZReportModal, setShowZReportModal] = useState(false);
  const [zReportData, setZReportData] = useState<any>(null);

  // Calculate aggregate stats
  const totalRevenue = sales.filter(s => s.status === 'completed').reduce((acc, sale) => acc + sale.total, 0);
  const totalItemsSold = sales.filter(s => s.status === 'completed').reduce((acc, sale) => acc + sale.items.reduce((sum, item) => sum + item.quantity, 0), 0);
  const lowStockItems = products.filter(p => p.stock < (p.minStockLevel || 5));

  // Prepare chart data (Sales by Date)
  const chartData = sales.reduce((acc: any[], sale) => {
    if (sale.status !== 'completed') return acc;
    const date = new Date(sale.date).toLocaleDateString(undefined, { weekday: 'short' });
    const existing = acc.find(d => d.name === date);
    if (existing) {
      existing.sales += sale.total;
    } else {
      acc.push({ name: date, sales: sale.total });
    }
    return acc;
  }, []).slice(-7);

  // CSV Export Logic
  const handleExportCSV = () => {
      const headers = ['Sale ID', 'Date', 'Total', 'Status', 'Items'];
      const rows = sales.map(s => [
          s.id,
          new Date(s.date).toLocaleString(),
          s.total.toFixed(2),
          s.status,
          s.items.map(i => `${i.quantity}x ${i.name}`).join('; ')
      ]);

      const csvContent = "data:text/csv;charset=utf-8," 
          + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `sales_report_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  // Generate Z-Report Data
  const generateZReport = () => {
      const today = new Date().toLocaleDateString();
      const todaysSales = sales.filter(s => new Date(s.date).toLocaleDateString() === today && s.status === 'completed');
      
      const total = todaysSales.reduce((sum, s) => sum + s.total, 0);
      const cash = todaysSales.reduce((sum, s) => sum + s.payments.filter(p => p.method === 'cash').reduce((pSum, p) => pSum + p.amount, 0), 0);
      const card = todaysSales.reduce((sum, s) => sum + s.payments.filter(p => p.method === 'card').reduce((pSum, p) => pSum + p.amount, 0), 0);
      
      setZReportData({
          date: today,
          total,
          cash,
          card,
          transactions: todaysSales.length
      });
      setShowZReportModal(true);
  };

  const handlePrintZReport = () => {
      if (zReportData) {
          printZReport(zReportData);
      }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto overflow-y-auto h-[calc(100vh-80px)] no-scrollbar">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-800">Dashboard & Reports</h2>
        <div className="flex gap-2">
            <button onClick={generateZReport} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow">
                <FileText size={16} /> Z-Report
            </button>
            <button onClick={handleExportCSV} className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm">
                <Download size={16} /> Export CSV
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="bg-indigo-100 p-4 rounded-full text-indigo-600">
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-slate-500 text-sm font-medium">Total Revenue</p>
            <h3 className="text-2xl font-bold text-slate-900">${totalRevenue.toFixed(2)}</h3>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="bg-blue-100 p-4 rounded-full text-blue-600">
            <TrendingUp size={24} />
          </div>
          <div>
            <p className="text-slate-500 text-sm font-medium">Items Sold</p>
            <h3 className="text-2xl font-bold text-slate-900">{totalItemsSold}</h3>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="bg-orange-100 p-4 rounded-full text-orange-600">
            <Package size={24} />
          </div>
          <div>
            <p className="text-slate-500 text-sm font-medium">Inventory Value</p>
            <h3 className="text-2xl font-bold text-slate-900">
              ${products.reduce((acc, p) => acc + (p.price * p.stock), 0).toFixed(2)}
            </h3>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm min-h-[300px]">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Sales Trends (Last 7 Days)</h3>
          {chartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} prefix="$" />
                  <Tooltip 
                    cursor={{fill: '#f1f5f9'}}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="sales" fill="#4f46e5" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400">
              <BarChart2 size={48} className="mb-4 opacity-20" />
              <p>No sales trends data available</p>
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <h3 className="text-lg font-bold text-slate-800">Low Stock Alerts</h3>
            {lowStockItems.length > 0 && <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded-full text-xs font-bold">{lowStockItems.length}</span>}
          </div>
          
          <div className="space-y-3 h-64 overflow-y-auto pr-2 no-scrollbar">
            {lowStockItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <CheckCircle size={48} className="mb-4 opacity-20" />
                <p>All stock levels are healthy</p>
              </div>
            ) : (
              lowStockItems.map(item => (
                <div key={item.id} className="flex justify-between items-center p-3 bg-red-50 border border-red-100 rounded-lg">
                  <div className="flex items-center gap-3">
                    <AlertTriangle size={18} className="text-red-500" />
                    <span className="text-slate-700 font-medium">{item.name}</span>
                  </div>
                  <span className="text-red-700 font-bold text-sm">{item.stock} left (Min: {item.minStockLevel || 5})</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Z-Report Modal */}
      {showZReportModal && zReportData && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative">
                  <button 
                    onClick={() => setShowZReportModal(false)}
                    className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
                  >
                      <X size={20} />
                  </button>

                  <div className="text-center mb-6 border-b border-slate-100 pb-4">
                      <h3 className="text-xl font-bold text-slate-900">End of Day Report</h3>
                      <p className="text-sm text-slate-500">{zReportData.date}</p>
                  </div>

                  <div className="space-y-3 mb-6">
                      <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-600">Total Sales</span>
                          <span className="font-bold text-slate-900 text-lg">${zReportData.total.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                          <span className="text-slate-600">Transactions</span>
                          <span className="font-medium text-slate-900">{zReportData.transactions}</span>
                      </div>
                      <div className="border-t border-slate-100 my-2 pt-2">
                        <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 uppercase font-semibold">Cash</span>
                            <span className="font-mono text-slate-700">${zReportData.cash.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs mt-1">
                            <span className="text-slate-500 uppercase font-semibold">Card</span>
                            <span className="font-mono text-slate-700">${zReportData.card.toFixed(2)}</span>
                        </div>
                      </div>
                  </div>

                  <button 
                    onClick={handlePrintZReport}
                    className="w-full bg-slate-800 text-white py-3 rounded-lg font-bold shadow-md hover:bg-slate-900 flex items-center justify-center gap-2"
                  >
                      <Printer size={18} /> Print Report
                  </button>
              </div>
          </div>
      )}
    </div>
  );
};
