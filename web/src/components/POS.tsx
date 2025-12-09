import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Product, CartItem, Sale, Customer, PaymentPart } from '../types';
import { Search, Trash2, ShoppingCart, CreditCard, Banknote, Minus, Plus, Receipt, UserPlus, X, Gift, History, Undo2, ScanBarcode, Camera, User, Printer, Percent, Tag } from 'lucide-react';
import { printReceipt } from '../services/printerService';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { BrowserMultiFormatReader } from '@zxing/library';

interface POSProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  addSale: (sale: Sale) => void;
  sales: Sale[];
  setSales: React.Dispatch<React.SetStateAction<Sale[]>>;
  customers: Customer[];
  setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
}

const TAX_RATE = 0.08; // 8% Tax Rate

export const POS: React.FC<POSProps> = ({ products, setProducts, addSale, customers, setCustomers, sales, setSales }) => {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  
  // Financial State
  const [discountPercent, setDiscountPercent] = useState<number>(0);

  // Modals
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [showReturnsModal, setShowReturnsModal] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  
  // Form State for New Customer
  const [newCustomerForm, setNewCustomerForm] = useState({ name: '', phone: '', email: '' });
  
  // Payment State
  const [splitPayments, setSplitPayments] = useState<PaymentPart[]>([]);
  const [currentPaymentAmount, setCurrentPaymentAmount] = useState<string>('');
  const [changeDue, setChangeDue] = useState<number>(0);
  const [showReceipt, setShowReceipt] = useState<Sale | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Keyboard Barcode Listener
  useEffect(() => {
    let barcodeBuffer = '';
    let lastKeyTime = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      // If typing in input, ignore
      if ((e.target as HTMLElement).tagName === 'INPUT') return;

      const currentTime = Date.now();
      if (currentTime - lastKeyTime > 100) {
        barcodeBuffer = '';
      }
      lastKeyTime = currentTime;

      if (e.key === 'Enter') {
        if (barcodeBuffer.length > 3) {
          handleBarcodeScan(barcodeBuffer);
        }
        barcodeBuffer = '';
      } else if (e.key.length === 1) {
        barcodeBuffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [products]);

  const handleBarcodeScan = (code: string) => {
    const product = products.find(p => p.barcode === code);
    if (product) {
      addToCart(product);
    } else {
      alert(`Product with barcode ${code} not found.`);
    }
  };

  // Scan barcode from base64 image
  const scanBarcodeFromImage = async (base64Image: string): Promise<string | null> => {
    try {
      // Create an image element from base64
      const img = new Image();
      img.src = `data:image/jpeg;base64,${base64Image}`;
      
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

      // Create a canvas to draw the image
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(img, 0, 0);
      
      // Use ZXing to decode barcode from canvas
      const codeReader = new BrowserMultiFormatReader();
      const result = await codeReader.decodeFromCanvas(canvas);
      return result.getText();
    } catch (error) {
      console.error('Barcode scanning error:', error);
      return null;
    }
  };

  // Camera Scanner using Capacitor Camera
  const startScanner = async () => {
    if (Capacitor.isNativePlatform()) {
      // Use Capacitor Camera on native
      try {
        const image = await CapCamera.getPhoto({
          quality: 90,
          allowEditing: false,
          resultType: CameraResultType.Base64,
          source: CameraSource.Camera,
          direction: 'back', // Use back camera
        });

        if (image.base64String) {
          // Scan barcode from captured image
          const barcode = await scanBarcodeFromImage(image.base64String);
          
          if (barcode) {
            // Found a barcode, look up product and add to cart
            handleBarcodeScan(barcode);
          } else {
            alert('No barcode detected in the image. Please try again or enter barcode manually.');
          }
        }
      } catch (err: any) {
        // User cancelled camera
        if (err.message !== 'User cancelled photos app') {
          console.error('Camera error:', err);
        }
      }
    } else {
      // Fallback to web camera API for web
      setShowScanner(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          if ('BarcodeDetector' in window) {
             detectBarcode(stream);
          } else {
            // Fallback: Use ZXing with video stream
            detectBarcodeWithZXing(stream);
          }
        }
      } catch (err) {
        console.error(err);
        setShowScanner(false);
      }
    }
  };

  // Detect barcode from video stream using ZXing (fallback for web)
  const detectBarcodeWithZXing = (stream: MediaStream) => {
    const codeReader = new BrowserMultiFormatReader();
    let scanning = true;
    
    const scanInterval = setInterval(async () => {
      if (!videoRef.current || !showScanner || !scanning) {
        clearInterval(scanInterval);
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
        return;
      }

      try {
        if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
          const canvas = document.createElement('canvas');
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
          const ctx = canvas.getContext('2d');
          
          if (ctx) {
            ctx.drawImage(videoRef.current, 0, 0);
            const result = await codeReader.decodeFromCanvas(canvas);
            const code = result.getText();
            
            if (code) {
              scanning = false;
              clearInterval(scanInterval);
              handleBarcodeScan(code);
              stopScanner();
            }
          }
        }
      } catch (e) {
        // Ignore detection errors, continue scanning
      }
    }, 300);
  };

  const detectBarcode = async (stream: MediaStream) => {
    // @ts-ignore - BarcodeDetector is experimental
    const barcodeDetector = new BarcodeDetector({ formats: ['qr_code', 'ean_13', 'upc_a'] });
    const interval = setInterval(async () => {
        if (!videoRef.current || !showScanner) {
            clearInterval(interval);
            return;
        }
        try {
            const barcodes = await barcodeDetector.detect(videoRef.current);
            if (barcodes.length > 0) {
                const code = barcodes[0].rawValue;
                handleBarcodeScan(code);
                stopScanner(); // Scan one item and close
            }
        } catch (e) {
            // Ignore detection errors
        }
    }, 500);
  };

  const stopScanner = () => {
     if (videoRef.current && videoRef.current.srcObject) {
         (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
     }
     setShowScanner(false);
  };

  // Computed Financials
  const filteredProducts = useMemo(() => {
    return products.filter(p => 
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.barcode && p.barcode.includes(searchQuery))
    );
  }, [products, searchQuery]);

  const subtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  }, [cart]);

  const discountAmount = useMemo(() => {
    return subtotal * (discountPercent / 100);
  }, [subtotal, discountPercent]);

  const taxAmount = useMemo(() => {
    return (subtotal - discountAmount) * TAX_RATE;
  }, [subtotal, discountAmount]);

  const total = useMemo(() => {
    return subtotal - discountAmount + taxAmount;
  }, [subtotal, discountAmount, taxAmount]);

  const totalPaid = useMemo(() => splitPayments.reduce((acc, p) => acc + p.amount, 0), [splitPayments]);
  const remainingDue = Math.max(0, total - totalPaid);

  // Actions
  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
        alert("Item out of stock!");
        return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
            alert("Cannot add more. Stock limit reached.");
            return prev;
        }
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const product = products.find(p => p.id === id);
        if (delta > 0 && product && item.quantity >= product.stock) {
            return item;
        }
        const newQty = Math.max(0, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const addPayment = (method: 'cash' | 'card' | 'gift_card') => {
    const amount = parseFloat(currentPaymentAmount);
    if (isNaN(amount) || amount <= 0) return;
    
    let paymentAmountToRecord = amount;
    
    // Logic: If payment exceeds remaining, check if cash for change.
    if (amount >= remainingDue) {
        paymentAmountToRecord = remainingDue;
        if (method === 'cash') {
            setChangeDue(amount - remainingDue);
        } else {
            setChangeDue(0);
        }
    } else {
        setChangeDue(0);
    }

    // Precision safety
    paymentAmountToRecord = Math.round(paymentAmountToRecord * 100) / 100;

    setSplitPayments([...splitPayments, { method, amount: paymentAmountToRecord }]);
    setCurrentPaymentAmount('');
  };

  const removePayment = (index: number) => {
      setSplitPayments(prev => prev.filter((_, i) => i !== index));
      setChangeDue(0); // Reset change
  };

  const handleCheckout = () => {
    if (Math.abs(remainingDue) > 0.01) {
        alert("Please complete full payment.");
        return;
    }

    const sale: Sale = {
      id: Date.now().toString(),
      items: [...cart],
      total: total,
      subtotal: subtotal,
      tax: taxAmount,
      discount: discountAmount,
      date: new Date().toISOString(),
      payments: splitPayments,
      customerId: selectedCustomer?.id,
      status: 'completed'
    };

    const newProducts = products.map(p => {
      const cartItem = cart.find(c => c.id === p.id);
      if (cartItem) {
        return { ...p, stock: Math.max(0, p.stock - cartItem.quantity) };
      }
      return p;
    });

    setProducts(newProducts);
    addSale(sale);
    
    // Reset
    setCart([]);
    setSplitPayments([]);
    setChangeDue(0);
    setDiscountPercent(0);
    setSelectedCustomer(null);
    setShowCheckoutModal(false);
    setShowReceipt(sale);
  };

  const handleRefund = (sale: Sale) => {
      if (sale.status !== 'completed') return;
      
      const confirmRefund = window.confirm(`Refund Sale #${sale.id.slice(-4)} for $${sale.total.toFixed(2)}?`);
      if (confirmRefund) {
          // Restore Stock
          const newProducts = products.map(p => {
              const item = sale.items.find(i => i.id === p.id);
              return item ? { ...p, stock: p.stock + item.quantity } : p;
          });
          setProducts(newProducts);

          // Update Sale Status
          setSales(prev => prev.map(s => s.id === sale.id ? { ...s, status: 'refunded' } : s));
          
          // Deduct points if customer attached
          if (sale.customerId) {
              setCustomers(prev => prev.map(c => {
                  if (c.id === sale.customerId) {
                      return {
                          ...c,
                          points: Math.max(0, c.points - Math.floor(sale.total)),
                          totalSpent: Math.max(0, c.totalSpent - sale.total)
                      };
                  }
                  return c;
              }));
          }
      }
  };

  const saveNewCustomer = () => {
      if (!newCustomerForm.name.trim() || !newCustomerForm.phone.trim()) {
          alert("Please enter a name and phone number.");
          return;
      }

      const newCustomer: Customer = {
          id: `c_${Date.now()}`,
          name: newCustomerForm.name,
          phone: newCustomerForm.phone,
          email: newCustomerForm.email,
          points: 0,
          totalSpent: 0
      };

      setCustomers(prev => [...prev, newCustomer]);
      setSelectedCustomer(newCustomer);
      setShowAddCustomerModal(false);
      setNewCustomerForm({ name: '', phone: '', email: '' });
  };

  const handlePrintReceipt = () => {
    if (showReceipt) {
      const customer = customers.find(c => c.id === showReceipt.customerId);
      printReceipt(showReceipt, customer);
    }
  };

  if (showReceipt) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-80px)] p-6 animate-in fade-in zoom-in duration-300">
        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-sm w-full border border-slate-200 relative print:shadow-none print:border-none">
          <button onClick={() => setShowReceipt(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 print:hidden">
             <X size={20} />
          </button>
          
          <div className="text-center mb-6">
            <div className="bg-green-100 text-green-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 print:hidden">
              <Receipt size={32} />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">Payment Successful!</h2>
            <p className="text-slate-500 text-sm">{new Date(showReceipt.date).toLocaleString()}</p>
            {showReceipt.customerId && <p className="text-indigo-600 text-xs mt-1 font-semibold">Customer: {customers.find(c => c.id === showReceipt.customerId)?.name}</p>}
          </div>
          
          <div className="border-t border-b border-slate-100 py-4 mb-4 space-y-2">
            {showReceipt.items.map(item => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-slate-600">{item.quantity}x {item.name}</span>
                <span className="font-medium text-slate-900">${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1 mb-4 text-sm">
            <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>${showReceipt.subtotal.toFixed(2)}</span>
            </div>
            {showReceipt.discount > 0 && (
                <div className="flex justify-between text-green-600">
                    <span>Discount</span>
                    <span>-${showReceipt.discount.toFixed(2)}</span>
                </div>
            )}
            <div className="flex justify-between text-slate-500">
                <span>Tax ({(TAX_RATE * 100)}%)</span>
                <span>${showReceipt.tax.toFixed(2)}</span>
            </div>
          </div>
          
          <div className="flex justify-between items-center mb-6 text-xl font-bold text-slate-900 border-t border-slate-200 pt-2">
            <span>Total</span>
            <span>${showReceipt.total.toFixed(2)}</span>
          </div>
          
          <div className="text-xs text-slate-500 mb-6 space-y-1">
             <p className="font-semibold">Payment Methods:</p>
             {showReceipt.payments.map((p, i) => (
                 <div key={i} className="flex justify-between">
                     <span className="capitalize">{p.method.replace('_', ' ')}</span>
                     <span>${p.amount.toFixed(2)}</span>
                 </div>
             ))}
          </div>

          <div className="flex gap-3 print:hidden">
            <button 
              onClick={handlePrintReceipt}
              className="flex-1 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 py-3 rounded-lg font-medium shadow-sm flex items-center justify-center gap-2"
            >
              <Printer size={18} /> Print
            </button>
            <button 
              onClick={() => setShowReceipt(null)}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-medium shadow-md"
            >
              New Sale
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-80px)] overflow-hidden relative">
      
      {/* Scanner Overlay */}
      {showScanner && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center">
             <video ref={videoRef} autoPlay playsInline className="w-full max-w-lg rounded-xl border-4 border-indigo-500" />
             <p className="text-white mt-4 font-medium">Point camera at barcode...</p>
             <button onClick={stopScanner} className="mt-8 bg-white text-black px-6 py-2 rounded-full font-bold">Cancel</button>
        </div>
      )}

      {/* Product Grid */}
      <div className="flex-1 p-6 overflow-y-auto no-scrollbar bg-slate-50/50">
        <div className="flex gap-4 mb-6">
             <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input 
                    type="text" 
                    placeholder="Search products or scan barcode..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
            </div>
            <button onClick={startScanner} className="bg-white border border-slate-200 text-slate-700 p-3 rounded-xl shadow-sm hover:bg-slate-50">
                <ScanBarcode size={24} />
            </button>
            <button onClick={() => setShowReturnsModal(true)} className="bg-white border border-slate-200 text-slate-700 p-3 rounded-xl shadow-sm hover:bg-slate-50" title="Returns">
                <History size={24} />
            </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 pb-20 lg:pb-0">
          {filteredProducts.map(product => (
            <div 
              key={product.id} 
              onClick={() => addToCart(product)}
              className={`bg-white p-4 rounded-xl border shadow-sm hover:shadow-md transition-all cursor-pointer group active:scale-95 ${product.stock === 0 ? 'opacity-50 grayscale border-slate-200' : 'border-slate-200'}`}
            >
              <div className="aspect-square bg-slate-100 rounded-lg mb-3 flex items-center justify-center overflow-hidden relative">
                {product.image ? (
                  <img src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <span className="text-2xl font-bold text-slate-300">{product.name.substring(0,2).toUpperCase()}</span>
                )}
                {product.stock === 0 && (
                    <div className="absolute inset-0 bg-black/10 flex items-center justify-center">
                        <span className="bg-red-500 text-white text-xs font-bold px-2 py-1 rounded">OUT OF STOCK</span>
                    </div>
                )}
              </div>
              <h3 className="font-semibold text-slate-800 text-sm line-clamp-1">{product.name}</h3>
              <div className="flex justify-between items-center mt-1">
                <span className={`text-xs ${product.stock < (product.minStockLevel || 5) ? 'text-red-500 font-bold' : 'text-slate-500'}`}>
                    {product.stock} in stock
                </span>
                <span className="font-bold text-indigo-600">${product.price.toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cart Sidebar */}
      <div className="w-full lg:w-96 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shadow-xl z-20 h-[50vh] lg:h-auto">
        {/* Customer Select */}
        <div className="p-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            {selectedCustomer ? (
                <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                        <div className="bg-indigo-100 text-indigo-700 w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs">
                            {selectedCustomer.name.substring(0,1)}
                        </div>
                        <div>
                            <p className="text-sm font-bold text-slate-800">{selectedCustomer.name}</p>
                            <p className="text-xs text-indigo-600">{selectedCustomer.points} pts</p>
                        </div>
                    </div>
                    <button onClick={() => setSelectedCustomer(null)} className="text-slate-400 hover:text-red-500"><X size={16}/></button>
                </div>
            ) : (
                <div className="w-full relative flex gap-2">
                    <div className="relative flex-1">
                        <select 
                            onChange={(e) => setSelectedCustomer(customers.find(c => c.id === e.target.value) || null)}
                            className="w-full bg-white border border-slate-200 text-sm rounded-lg p-2 pl-8 appearance-none focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            defaultValue=""
                        >
                            <option value="" disabled>Add Customer to Sale</option>
                            {customers.map(c => (
                                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                            ))}
                        </select>
                        <UserPlus size={16} className="absolute left-2.5 top-2.5 text-slate-400" />
                    </div>
                    <button 
                        onClick={() => setShowAddCustomerModal(true)} 
                        className="bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors"
                        title="Add New Customer"
                    >
                        <Plus size={20} />
                    </button>
                </div>
            )}
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
              <ShoppingCart size={48} className="mb-4 opacity-20" />
              <p>Your cart is empty</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="flex-1">
                  <p className="font-medium text-slate-800 text-sm">{item.name}</p>
                  <p className="text-xs text-indigo-600 font-bold">${(item.price * item.quantity).toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-3 bg-white rounded-lg border border-slate-200 px-2 py-1">
                  <button onClick={() => updateQuantity(item.id, -1)} className="p-1 hover:text-red-500"><Minus size={14} /></button>
                  <span className="text-sm font-semibold w-4 text-center">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, 1)} className="p-1 hover:text-green-500"><Plus size={14} /></button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Cart Footer */}
        <div className="p-6 bg-slate-50 border-t border-slate-200">
          <div className="space-y-2 mb-4">
            <div className="flex justify-between items-center text-sm text-slate-500">
                <span>Subtotal</span>
                <span>${subtotal.toFixed(2)}</span>
            </div>
            
            <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-1 text-slate-500"><Tag size={14}/> Discount</span>
                <div className="flex items-center gap-2">
                    <input 
                        type="number" 
                        min="0" max="100"
                        value={discountPercent} 
                        onChange={(e) => setDiscountPercent(Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                        className="w-12 text-right border border-slate-300 rounded px-1 py-0.5 text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                    <span className="text-slate-500">%</span>
                    <span className="text-red-500 font-medium w-16 text-right">-${discountAmount.toFixed(2)}</span>
                </div>
            </div>

            <div className="flex justify-between items-center text-sm text-slate-500">
                <span>Tax ({(TAX_RATE * 100)}%)</span>
                <span>${taxAmount.toFixed(2)}</span>
            </div>
            
            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                <span className="text-slate-800 font-bold">Total</span>
                <span className="text-slate-900 font-bold text-xl">${total.toFixed(2)}</span>
            </div>
          </div>
          
          <button 
            disabled={cart.length === 0}
            onClick={() => {
                setSplitPayments([]); 
                setChangeDue(0);
                setCurrentPaymentAmount(total.toFixed(2));
                setShowCheckoutModal(true);
            }}
            className="w-full bg-slate-900 text-white py-4 rounded-xl font-bold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-800 active:scale-95 transition-all"
          >
            Pay ${total.toFixed(2)}
          </button>
        </div>
      </div>

      {/* Checkout Modal with Split Payments */}
      {showCheckoutModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-slate-900">Payment</h3>
                <button onClick={() => setShowCheckoutModal(false)}><X className="text-slate-400" /></button>
            </div>
            
            <div className="bg-slate-100 p-4 rounded-xl mb-6 flex justify-between items-center">
                 <div>
                     <p className="text-xs text-slate-500 uppercase font-bold">Total Due</p>
                     <p className="text-2xl font-bold text-slate-900">${total.toFixed(2)}</p>
                 </div>
                 <div className="text-right">
                     <p className="text-xs text-slate-500 uppercase font-bold">Remaining</p>
                     <p className={`text-xl font-bold ${remainingDue > 0 ? 'text-red-600' : 'text-green-600'}`}>${remainingDue.toFixed(2)}</p>
                 </div>
            </div>

            {/* Split Payment List */}
            {splitPayments.length > 0 && (
                <div className="mb-6 space-y-2">
                    {splitPayments.map((p, idx) => (
                        <div key={idx} className="flex justify-between items-center text-sm bg-green-50 p-2 rounded border border-green-100">
                            <span className="capitalize flex items-center gap-2">
                                {p.method === 'card' ? <CreditCard size={14} /> : p.method === 'cash' ? <Banknote size={14} /> : <Gift size={14} />}
                                {p.method.replace('_', ' ')}
                            </span>
                            <div className="flex items-center gap-2">
                                <span className="font-bold">${p.amount.toFixed(2)}</span>
                                <button 
                                    onClick={() => removePayment(idx)}
                                    className="text-red-400 hover:text-red-600"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
            
            {/* Change Due Display */}
            {changeDue > 0 && (
                <div className="mb-6 bg-yellow-50 border border-yellow-200 p-4 rounded-xl flex justify-between items-center">
                    <span className="text-yellow-800 font-bold uppercase text-sm">Change Due</span>
                    <span className="text-2xl font-bold text-yellow-900">${changeDue.toFixed(2)}</span>
                </div>
            )}

            {remainingDue > 0 && (
                <div className="space-y-4 mb-8">
                    <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500">
                        <span className="pl-4 text-slate-500 font-bold">$</span>
                        <input 
                            type="number" 
                            value={currentPaymentAmount}
                            onChange={(e) => setCurrentPaymentAmount(e.target.value)}
                            className="w-full p-3 outline-none font-bold text-lg"
                            placeholder="Amount"
                        />
                    </div>
                    
                    <div className="grid grid-cols-3 gap-3">
                        <button 
                            onClick={() => addPayment('card')}
                            className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-all"
                        >
                            <CreditCard size={20} className="mb-1" />
                            <span className="text-xs font-bold">Card</span>
                        </button>
                        <button 
                            onClick={() => addPayment('cash')}
                            className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-all"
                        >
                            <Banknote size={20} className="mb-1" />
                            <span className="text-xs font-bold">Cash</span>
                        </button>
                        <button 
                            onClick={() => addPayment('gift_card')}
                            className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-all"
                        >
                            <Gift size={20} className="mb-1" />
                            <span className="text-xs font-bold">Gift</span>
                        </button>
                    </div>
                </div>
            )}

            <button 
                onClick={handleCheckout}
                disabled={remainingDue > 0.01}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white py-3 rounded-lg font-bold shadow-md"
            >
                {changeDue > 0 ? `Complete Transaction (Give $${changeDue.toFixed(2)})` : 'Complete Transaction'}
            </button>
          </div>
        </div>
      )}

      {/* Returns Modal */}
      {showReturnsModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl w-full max-w-2xl p-6 shadow-2xl h-[80vh] flex flex-col">
                  <div className="flex justify-between items-center mb-6">
                      <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2"><History /> Transaction History & Returns</h3>
                      <button onClick={() => setShowReturnsModal(false)}><X className="text-slate-400" /></button>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto space-y-4">
                      {sales.length === 0 ? (
                          <p className="text-center text-slate-400 py-12">No transactions recorded.</p>
                      ) : (
                          [...sales].reverse().map(sale => (
                              <div key={sale.id} className="border border-slate-200 rounded-xl p-4 hover:bg-slate-50 transition-colors">
                                  <div className="flex justify-between items-start mb-2">
                                      <div>
                                          <p className="font-bold text-slate-800">Sale #{sale.id.slice(-6)}</p>
                                          <p className="text-xs text-slate-500">{new Date(sale.date).toLocaleString()}</p>
                                      </div>
                                      <div className="text-right">
                                          <p className="font-bold text-slate-900">${sale.total.toFixed(2)}</p>
                                          <span className={`text-xs px-2 py-0.5 rounded-full font-bold uppercase ${sale.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                              {sale.status}
                                          </span>
                                      </div>
                                  </div>
                                  <div className="text-sm text-slate-600 mb-3 pl-2 border-l-2 border-slate-200">
                                      {sale.items.map(i => (
                                          <div key={i.id}>{i.quantity}x {i.name}</div>
                                      ))}
                                  </div>
                                  <div className="text-xs text-slate-500 mb-2 flex gap-4">
                                      <span>Subtotal: ${sale.subtotal.toFixed(2)}</span>
                                      <span>Tax: ${sale.tax.toFixed(2)}</span>
                                      {sale.discount > 0 && <span className="text-green-600">Discount: -${sale.discount.toFixed(2)}</span>}
                                  </div>
                                  {sale.status === 'completed' && (
                                      <button 
                                        onClick={() => handleRefund(sale)}
                                        className="text-sm flex items-center gap-1 text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors border border-red-200"
                                      >
                                          <Undo2 size={14} /> Process Refund
                                      </button>
                                  )}
                              </div>
                          ))
                      )}
                  </div>
              </div>
          </div>
      )}

      {/* Add Customer Modal */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-slate-900">Add New Customer</h3>
                    <button onClick={() => setShowAddCustomerModal(false)}><X className="text-slate-400" /></button>
                </div>
                
                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Name</label>
                        <input 
                            type="text" 
                            value={newCustomerForm.name}
                            onChange={e => setNewCustomerForm({...newCustomerForm, name: e.target.value})}
                            className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="John Doe"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Phone</label>
                        <input 
                            type="tel" 
                            value={newCustomerForm.phone}
                            onChange={e => setNewCustomerForm({...newCustomerForm, phone: e.target.value})}
                            className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="(555) 000-0000"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email (Optional)</label>
                        <input 
                            type="email" 
                            value={newCustomerForm.email}
                            onChange={e => setNewCustomerForm({...newCustomerForm, email: e.target.value})}
                            className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="john@example.com"
                        />
                    </div>
                    
                    <button 
                        onClick={saveNewCustomer}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-bold mt-2"
                    >
                        Save Customer
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};