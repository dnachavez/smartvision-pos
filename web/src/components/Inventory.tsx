import React, { useState, useRef, useCallback } from 'react';
import { Product, AIStockCount } from '../types';
import { generateProductDetails, countInventoryItems } from '../services/geminiService';
import { Camera, Plus, RefreshCw, X, Check, Loader2, Image as ImageIcon, Box, Upload, ScanLine, AlertTriangle, Eye, Edit2, Trash2 } from 'lucide-react';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';

interface InventoryProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
}

export const Inventory: React.FC<InventoryProps> = ({ products, setProducts }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'scan_product' | 'count_stock' | null>(null);
  const [selectedProductForCount, setSelectedProductForCount] = useState<Product | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Count Verification State
  const [showCountResultModal, setShowCountResultModal] = useState(false);
  const [countResult, setCountResult] = useState<{count: number, confidence: number, image: string} | null>(null);
  const [adjustedCount, setAdjustedCount] = useState<number>(0);

  // Form State
  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '',
    category: '',
    price: 0,
    stock: 0,
    minStockLevel: 5,
    description: '',
    barcode: ''
  });
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isLoadingAI, setIsLoadingAI] = useState(false);

  // Camera Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = async (mode: 'scan_product' | 'count_stock', product?: Product) => {
    setCameraMode(mode);
    if (product) setSelectedProductForCount(product);
    
    if (Capacitor.isNativePlatform()) {
      // Use Capacitor Camera on native
      try {
        const image = await CapCamera.getPhoto({
          quality: 90,
          allowEditing: false,
          resultType: CameraResultType.Base64,
          source: CameraSource.Camera,
          direction: 'back',
        });

        const base64 = image.base64String || '';
        const dataUrl = `data:image/jpeg;base64,${base64}`;
        setCapturedImage(dataUrl);

        if (mode === 'scan_product') {
          analyzeProductImage(base64);
        } else if (mode === 'count_stock' && product) {
          performStockCount(base64, product, dataUrl);
        }
      } catch (err) {
        console.error("Camera error:", err);
        alert("Could not access camera.");
        setCameraMode(null);
        if (!showCountResultModal) {
          setSelectedProductForCount(null);
        }
      }
    } else {
      // Fallback to web camera API for web
      setIsCameraOpen(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' } 
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Camera error:", err);
        alert("Could not access camera.");
        setIsCameraOpen(false);
        setCameraMode(null);
        if (!showCountResultModal) {
          setSelectedProductForCount(null);
        }
      }
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setIsCameraOpen(false);
    setCameraMode(null);
    if (!showCountResultModal) {
        setSelectedProductForCount(null);
    }
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        // Set canvas dimensions to match video
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0);
        
        const dataUrl = canvasRef.current.toDataURL('image/jpeg');
        // Remove prefix for API
        const base64 = dataUrl.split(',')[1];
        
        stopCamera();

        if (cameraMode === 'scan_product') {
           setCapturedImage(dataUrl); // For UI display
           analyzeProductImage(base64);
        } else if (cameraMode === 'count_stock' && selectedProductForCount) {
           performStockCount(base64, selectedProductForCount, dataUrl);
        }
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setCapturedImage(result);
        const base64 = result.split(',')[1];
        if (!isModalOpen) setIsModalOpen(true);
        analyzeProductImage(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeProductImage = async (base64: string) => {
    setIsLoadingAI(true);
    // If not adding a new product (modal not open), open it now
    if (!isModalOpen) setIsModalOpen(true);

    try {
      const details = await generateProductDetails(base64);
      setNewProduct(prev => ({
        ...prev,
        name: details.name,
        description: details.description,
        category: details.category,
        price: details.suggestedPrice,
        stock: details.suggestedStock || 1 // Use AI-detected quantity, default to 1 if not provided
      }));
    } catch (e) {
      alert("Failed to analyze product. Please try again or enter details manually.");
    } finally {
      setIsLoadingAI(false);
    }
  };

  const performStockCount = async (base64: string, product: Product, dataUrl: string) => {
    setIsLoadingAI(true);
    try {
      const result: AIStockCount = await countInventoryItems(base64, product.name);
      setCountResult({
          count: result.count,
          confidence: result.confidence,
          image: dataUrl
      });
      setAdjustedCount(result.count);
      setShowCountResultModal(true);
    } catch (e) {
      alert("Failed to count items.");
      setSelectedProductForCount(null);
    } finally {
      setIsLoadingAI(false);
    }
  };

  const finalizeStockUpdate = () => {
      if (selectedProductForCount) {
          setProducts(prev => prev.map(p => 
            p.id === selectedProductForCount.id ? { ...p, stock: adjustedCount } : p
          ));
      }
      setShowCountResultModal(false);
      setCountResult(null);
      setSelectedProductForCount(null);
  };

  const handleEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setIsEditing(true);
    setNewProduct({
      name: product.name,
      category: product.category,
      price: product.price,
      stock: product.stock,
      minStockLevel: product.minStockLevel || 5,
      description: product.description,
      barcode: product.barcode || ''
    });
    setCapturedImage(product.image || null);
    setIsModalOpen(true);
  };

  const handleDeleteProduct = (productId: string) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      setProducts(products.filter(p => p.id !== productId));
    }
  };

  const handleSaveProduct = () => {
    if (!newProduct.name || !newProduct.price) {
      alert("Please fill in basic product details.");
      return;
    }

    if (isEditing && editingProductId) {
      // Update existing product
      setProducts(products.map(p => 
        p.id === editingProductId 
          ? {
              ...p,
              name: newProduct.name!,
              price: Number(newProduct.price),
              category: newProduct.category || 'Uncategorized',
              stock: Number(newProduct.stock) || 0,
              minStockLevel: Number(newProduct.minStockLevel) || 5,
              description: newProduct.description || '',
              image: capturedImage || p.image,
              barcode: newProduct.barcode || ''
            }
          : p
      ));
    } else {
      // Create new product
      const product: Product = {
        id: Date.now().toString(),
        name: newProduct.name!,
        price: Number(newProduct.price),
        category: newProduct.category || 'Uncategorized',
        stock: Number(newProduct.stock) || 0,
        minStockLevel: Number(newProduct.minStockLevel) || 5,
        description: newProduct.description || '',
        image: capturedImage || undefined,
        barcode: newProduct.barcode || ''
      };

      setProducts([...products, product]);
    }

    // Reset form
    setIsModalOpen(false);
    setIsEditing(false);
    setEditingProductId(null);
    setNewProduct({ name: '', category: '', price: 0, stock: 0, minStockLevel: 5, description: '', barcode: '' });
    setCapturedImage(null);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setIsEditing(false);
    setEditingProductId(null);
    setNewProduct({ name: '', category: '', price: 0, stock: 0, minStockLevel: 5, description: '', barcode: '' });
    setCapturedImage(null);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto h-[calc(100vh-80px)] overflow-y-auto no-scrollbar pb-24">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Inventory</h2>
          <p className="text-slate-500 text-sm">Manage your catalog, set alerts, and track stock.</p>
        </div>
        <button 
          onClick={() => {
            setIsEditing(false);
            setEditingProductId(null);
            setNewProduct({ name: '', category: '', price: 0, stock: 0, minStockLevel: 5, description: '', barcode: '' });
            setCapturedImage(null);
            setIsModalOpen(true);
          }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg transition-all"
        >
          <Plus size={20} />
          <span className="hidden sm:inline">Add Product</span>
        </button>
      </div>

      {isLoadingAI && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center flex-col text-white backdrop-blur-sm">
          <Loader2 className="animate-spin mb-4" size={48} />
          <p className="text-lg font-medium">AI is Analyzing...</p>
        </div>
      )}

      {/* Camera Overlay */}
      {isCameraOpen && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
           <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
           <canvas ref={canvasRef} className="hidden" />
           
           <div className="absolute bottom-10 left-0 right-0 flex justify-center items-center gap-8">
             <button onClick={stopCamera} className="bg-red-500 p-4 rounded-full text-white shadow-lg">
               <X size={32} />
             </button>
             <button onClick={captureImage} className="bg-white p-6 rounded-full text-indigo-600 shadow-xl ring-4 ring-indigo-300">
               <Camera size={40} />
             </button>
           </div>
           <div className="absolute top-10 left-0 right-0 text-center">
             <span className="bg-black/60 text-white px-6 py-3 rounded-full text-sm font-medium backdrop-blur-md">
                {cameraMode === 'scan_product' ? 'Take a photo of the new product' : `Scanning stock for: ${selectedProductForCount?.name}`}
             </span>
           </div>
        </div>
      )}

      {/* Count Verification Modal */}
      {showCountResultModal && countResult && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row max-h-[90vh]">
                <div className="w-full md:w-1/2 bg-black flex items-center justify-center p-4 relative">
                    <img src={countResult.image} alt="Counted Stock" className="max-w-full max-h-[60vh] object-contain rounded" />
                    <div className="absolute bottom-4 left-4 bg-black/70 text-white px-3 py-1 rounded text-xs font-mono">
                        Confidence: {(countResult.confidence * 100).toFixed(0)}%
                    </div>
                </div>
                <div className="w-full md:w-1/2 p-6 flex flex-col">
                    <div className="flex justify-between items-start mb-6">
                        <div>
                            <h3 className="text-xl font-bold text-slate-800">Count Results</h3>
                            <p className="text-sm text-slate-500">Verify the AI count before updating.</p>
                        </div>
                        <button onClick={() => { setShowCountResultModal(false); setSelectedProductForCount(null); }} className="text-slate-400 hover:text-red-500">
                            <X size={24} />
                        </button>
                    </div>

                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-6 mb-6 text-center">
                        <div className="text-indigo-600 font-medium mb-2 uppercase text-xs tracking-wider">AI Detected</div>
                        <div className="text-5xl font-bold text-indigo-900 mb-2">{countResult.count}</div>
                        <div className="text-indigo-400 text-sm">Items found</div>
                    </div>

                    <div className="mb-8">
                        <label className="block text-sm font-bold text-slate-700 mb-2">Adjusted Count</label>
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={() => setAdjustedCount(Math.max(0, adjustedCount - 1))}
                                className="w-12 h-12 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 text-slate-600"
                            >
                                -
                            </button>
                            <input 
                                type="number" 
                                value={adjustedCount}
                                onChange={(e) => setAdjustedCount(parseInt(e.target.value) || 0)}
                                className="flex-1 h-12 text-center text-xl font-bold border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                            <button 
                                onClick={() => setAdjustedCount(adjustedCount + 1)}
                                className="w-12 h-12 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 text-slate-600"
                            >
                                +
                            </button>
                        </div>
                    </div>

                    <div className="mt-auto flex gap-3">
                        <button 
                            onClick={() => { setShowCountResultModal(false); startCamera('count_stock', selectedProductForCount!); }}
                            className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-colors"
                        >
                            Retake
                        </button>
                        <button 
                            onClick={finalizeStockUpdate}
                            className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 shadow-md transition-colors flex items-center justify-center gap-2"
                        >
                            <Check size={20} /> Update Stock
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* Add Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="text-lg font-semibold text-slate-800">{isEditing ? 'Edit Product' : 'New Product'}</h3>
              <button onClick={handleCloseModal}><X className="text-slate-400 hover:text-slate-600" /></button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              {/* AI Action Area */}
              <div className="mb-6 bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                {capturedImage ? (
                   <div className="relative w-32 h-32 mb-4">
                     <img src={capturedImage} alt="Preview" className="w-full h-full object-cover rounded-lg shadow-md" />
                     <button onClick={() => setCapturedImage(null)} className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full"><X size={12}/></button>
                   </div>
                ) : (
                  <div className="mb-4 text-indigo-400">
                    <ImageIcon size={48} className="mx-auto opacity-50" />
                  </div>
                )}
                
                <p className="text-sm text-indigo-800 mb-3 font-medium">Auto-fill details from a photo</p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => startCamera('scan_product')}
                    className="bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-sm transition-colors"
                  >
                    <Camera size={16} />
                    Camera
                  </button>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 shadow-sm transition-colors"
                  >
                    <Upload size={16} />
                    Upload
                  </button>
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload} />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Product Name</label>
                  <input 
                    type="text" 
                    value={newProduct.name} 
                    onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                    className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    placeholder="e.g., Organic Green Tea"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Price ($)</label>
                    <input 
                      type="number" 
                      value={newProduct.price} 
                      onChange={e => setNewProduct({...newProduct, price: parseFloat(e.target.value)})}
                      className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Stock Qty</label>
                    <input 
                      type="number" 
                      value={newProduct.stock} 
                      onChange={e => setNewProduct({...newProduct, stock: parseInt(e.target.value)})}
                      className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Barcode</label>
                        <div className="relative">
                            <input 
                                type="text" 
                                value={newProduct.barcode} 
                                onChange={e => setNewProduct({...newProduct, barcode: e.target.value})}
                                className="w-full border border-slate-300 rounded-lg p-2.5 pl-8 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                placeholder="Scan or type"
                            />
                            <ScanLine size={14} className="absolute left-2.5 top-3 text-slate-400" />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Low Stock Alert</label>
                        <input 
                            type="number" 
                            value={newProduct.minStockLevel} 
                            onChange={e => setNewProduct({...newProduct, minStockLevel: parseInt(e.target.value)})}
                            className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                    </div>
                </div>

                <div>
                   <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Category</label>
                   <input 
                      type="text" 
                      value={newProduct.category} 
                      onChange={e => setNewProduct({...newProduct, category: e.target.value})}
                      className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      placeholder="e.g., Beverages"
                    />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Description (AI Generated)</label>
                  <textarea 
                    value={newProduct.description} 
                    onChange={e => setNewProduct({...newProduct, description: e.target.value})}
                    className="w-full border border-slate-300 rounded-lg p-2.5 h-24 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm text-slate-600"
                    placeholder="Short description..."
                  />
                </div>
              </div>
            </div>
            
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button onClick={handleCloseModal} className="text-slate-500 hover:text-slate-800 font-medium px-4 py-2">Cancel</button>
              <button onClick={handleSaveProduct} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-medium shadow-md">
                {isEditing ? 'Update Product' : 'Save Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product List */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[800px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Product</th>
                <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Barcode</th>
                <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Price</th>
                <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Stock</th>
                <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center">
                      <Box size={48} className="mb-4 opacity-20" />
                      <p>No products in inventory. Add one to get started.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {product.image ? (
                            <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-slate-400 font-bold text-xs">{product.name.substring(0,2).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{product.name}</p>
                          <p className="text-xs text-slate-500 truncate max-w-[200px]">{product.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 whitespace-nowrap">
                      <span className="bg-slate-100 px-2 py-1 rounded text-xs font-medium border border-slate-200">{product.category}</span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 font-mono whitespace-nowrap">
                      {product.barcode || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-900 text-right whitespace-nowrap">${product.price.toFixed(2)}</td>
                    <td className="px-6 py-4 text-center whitespace-nowrap">
                      <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        product.stock < (product.minStockLevel || 5) ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                      }`}>
                        {product.stock}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleEditProduct(product)}
                          title="Edit Product"
                          className="text-blue-600 hover:text-blue-800 p-2 hover:bg-blue-50 rounded-full transition-colors"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button 
                          onClick={() => startCamera('count_stock', product)}
                          title="AI Count Stock"
                          className="text-indigo-600 hover:text-indigo-800 p-2 hover:bg-indigo-50 rounded-full transition-colors"
                        >
                          <Eye size={18} />
                        </button>
                        <button 
                          onClick={() => handleDeleteProduct(product.id)}
                          title="Delete Product"
                          className="text-red-600 hover:text-red-800 p-2 hover:bg-red-50 rounded-full transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};