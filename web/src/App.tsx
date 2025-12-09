import React, { useState, useEffect } from 'react';
import { ViewState, Product, Sale, Customer, User } from './types';
import { POS } from './components/POS';
import { Inventory } from './components/Inventory';
import { Reports } from './components/Reports';
import { LayoutGrid, ShoppingBag, BarChart2, ScanEye, LogOut, Lock, Users } from 'lucide-react';
import { storage } from './utils/storage';

const MOCK_USER: User = { id: 'u1', name: 'Admin User', role: 'admin', pin: '1234' };

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [loginError, setLoginError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [currentView, setCurrentView] = useState<ViewState>(ViewState.POS);
  
  // Data State - initialized as empty arrays, loaded only from SharedPreferences
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  // Initialize data from storage on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        // Migrate from localStorage if needed
        await storage.migrateFromLocalStorage();

        // Load products
        const productsData = await storage.get('products');
        if (productsData) {
          setProducts(JSON.parse(productsData));
        }

        // Load sales
        const salesData = await storage.get('sales');
        if (salesData) {
          setSales(JSON.parse(salesData));
        }

        // Load customers
        const customersData = await storage.get('customers');
        if (customersData) {
          setCustomers(JSON.parse(customersData));
        }
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  // Persistence Effects
  useEffect(() => {
    if (!isLoading) {
      storage.set('products', JSON.stringify(products));
    }
  }, [products, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      storage.set('sales', JSON.stringify(sales));
    }
  }, [sales, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      storage.set('customers', JSON.stringify(customers));
    }
  }, [customers, isLoading]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === MOCK_USER.pin) {
      setCurrentUser(MOCK_USER);
      setPinInput('');
      setLoginError(false);
    } else {
      setLoginError(true);
      setPinInput('');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentView(ViewState.POS);
  };

  const handleAddSale = (sale: Sale) => {
    setSales([...sales, sale]);
    // Update Customer points if applicable
    if (sale.customerId) {
      setCustomers(prev => prev.map(c => {
        if (c.id === sale.customerId) {
          return {
            ...c,
            points: c.points + Math.floor(sale.total),
            totalSpent: c.totalSpent + sale.total
          };
        }
        return c;
      }));
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm text-center">
          <div className="bg-indigo-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock className="text-indigo-600" size={32} />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">SmartVision POS</h1>
          <p className="text-slate-500 mb-8">Enter PIN to access terminal</p>
          
          <form onSubmit={handleLogin}>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full text-center text-3xl tracking-[1em] font-bold border-b-2 border-slate-200 focus:border-indigo-600 outline-none py-4 mb-8 text-slate-800 placeholder-transparent"
              placeholder="0000"
              autoFocus
            />
            {loginError && <p className="text-red-500 text-sm mb-4">Incorrect PIN (Try 1234)</p>}
            <button 
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-lg transition-transform active:scale-95"
            >
              Unlock
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans">
      {/* Navigation Header (Sticky) */}
      <header className="h-20 bg-white border-b border-slate-200 sticky top-0 z-30 px-6 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg text-white">
            <ScanEye size={24} />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 leading-none">SmartVision POS</h1>
            <span className="text-xs text-slate-500 font-medium">Store: Main Branch • User: {currentUser.name}</span>
          </div>
        </div>

        <nav className="flex bg-slate-100 p-1 rounded-xl overflow-x-auto">
          <button
            onClick={() => setCurrentView(ViewState.POS)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              currentView === ViewState.POS 
                ? 'bg-white text-indigo-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShoppingBag size={18} />
            <span className="hidden md:inline">Register</span>
          </button>
          
          <button
            onClick={() => setCurrentView(ViewState.INVENTORY)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              currentView === ViewState.INVENTORY 
                ? 'bg-white text-indigo-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutGrid size={18} />
            <span className="hidden md:inline">Inventory</span>
          </button>

          <button
            onClick={() => setCurrentView(ViewState.REPORTS)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              currentView === ViewState.REPORTS 
                ? 'bg-white text-indigo-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart2 size={18} />
            <span className="hidden md:inline">Reports</span>
          </button>
        </nav>

        <button 
          onClick={handleLogout}
          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors ml-2"
          title="Logout"
        >
          <LogOut size={20} />
        </button>
      </header>

      {/* Main Content Area */}
      <main>
        {currentView === ViewState.POS && (
          <POS 
            products={products} 
            setProducts={setProducts} 
            customers={customers}
            setCustomers={setCustomers}
            sales={sales}
            addSale={handleAddSale} 
            setSales={setSales} // Needed for Refunds
          />
        )}
        
        {currentView === ViewState.INVENTORY && (
          <Inventory 
            products={products} 
            setProducts={setProducts} 
          />
        )}

        {currentView === ViewState.REPORTS && (
          <Reports 
            sales={sales} 
            products={products} 
          />
        )}
      </main>
    </div>
  );
};

export default App;
