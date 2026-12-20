import { appAlert, appConfirm, appToast } from '../components/common/ConfirmDialog';
import { Modal } from "../components/common/Modal";
import { GlassButton, GlassCard } from '../components/liquid-glass';
import React, { useMemo, useState } from 'react';
import { getBusinessTerminology } from '../utils/businessType';
import {
  Boxes,
  PackagePlus,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Pencil,
  X,
  Search,
  AlertTriangle,
  WalletCards,
  Globe2,
  CheckCircle2,
  Ban,
  PackageCheck,
  Banknote,
  QrCode,
  CreditCard,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';
import { Organization, Product, ProductSale, ProductSaleItem } from '../types';

interface ProductsViewProps {
  org: Organization;
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  productSales: ProductSale[];
  setProductSales: React.Dispatch<React.SetStateAction<ProductSale[]>>;
}

type PaymentMethod = 'pix' | 'credit' | 'debit' | 'cash';
type ViewMode = 'sell' | 'catalog' | 'orders';

const localDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const localTime = (date = new Date()) => date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false });

const money = (value: number) => `R$ ${Number(value || 0).toFixed(2).replace('.', ',')}`;

export const ProductsView: React.FC<ProductsViewProps> = ({
  org,
  products,
  setProducts,
  productSales,
  setProductSales,
}) => {
  const term = getBusinessTerminology(org);
  const [mode, setMode] = useState<ViewMode>('sell');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [catalogModal, setCatalogModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [orderPayments, setOrderPayments] = useState<Record<string, PaymentMethod>>({});

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('0');
  const [category, setCategory] = useState('Finalizadores');
  const [sku, setSku] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [active, setActive] = useState(true);
  const [publicVisible, setPublicVisible] = useState(true);

  const activeProducts = useMemo(() => products.filter((p) => p.active !== false), [products]);
  const today = localDateKey();
  const completedToday = useMemo(() => productSales.filter((sale) => sale.status === 'completed' && sale.date === today), [productSales, today]);
  const pendingOrders = useMemo(() => productSales.filter((sale) => sale.origin === 'public' && sale.status === 'pending').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), [productSales]);
  const lowStockCount = products.filter((p) => p.active !== false && Number(p.stock || 0) <= 3).length;
  const todayRevenue = completedToday.reduce((sum, sale) => sum + Number(sale.total || 0), 0);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeProducts;
    return activeProducts.filter((product) => `${product.name} ${product.category} ${product.sku || ''}`.toLowerCase().includes(q));
  }, [activeProducts, query]);

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((product) => `${product.name} ${product.category} ${product.sku || ''}`.toLowerCase().includes(q));
  }, [products, query]);

  const cartItems = useMemo<ProductSaleItem[]>(() => Object.entries(cart)
    .map(([productId, quantity]) => {
      const product = products.find((item) => item.id === productId);
      if (!product || quantity <= 0) return null;
      return {
        product_id: product.id,
        name: product.name,
        price: Number(product.price || 0),
        quantity,
        cost: Number(product.cost || 0),
      } as ProductSaleItem;
    })
    .filter(Boolean) as ProductSaleItem[], [cart, products]);

  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const changeCart = (product: Product, delta: number) => {
    setCart((current) => {
      const nextQty = Math.max(0, Math.min(Number(product.stock || 0), Number(current[product.id] || 0) + delta));
      const next = { ...current };
      if (nextQty <= 0) delete next[product.id];
      else next[product.id] = nextQty;
      return next;
    });
  };

  const finalizeSale = () => {
    if (cartItems.length === 0) return;
    const insufficient = cartItems.find((item) => Number(products.find((p) => p.id === item.product_id)?.stock || 0) < item.quantity);
    if (insufficient) {
      void appAlert(`Estoque insuficiente para ${insufficient.name}.`, { title: 'Estoque insuficiente', tone: 'warning' });
      return;
    }

    const now = new Date();
    const sale: ProductSale = {
      id: `ps-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      org_id: org.id,
      origin: 'internal',
      status: 'completed',
      items: cartItems,
      total: cartTotal,
      customer_name: customerName.trim() || undefined,
      customer_phone: customerPhone.trim() || undefined,
      payment_method: paymentMethod,
      date: localDateKey(now),
      time: localTime(now),
      created_at: now.toISOString(),
      completed_at: now.toISOString(),
    };

    setProducts((current) => current.map((product) => {
      const sold = cartItems.find((item) => item.product_id === product.id);
      return sold ? { ...product, stock: Math.max(0, Number(product.stock || 0) - sold.quantity) } : product;
    }));
    setProductSales((current) => [sale, ...current]);
    setCart({});
    setCustomerName('');
    setCustomerPhone('');
    setPaymentMethod('pix');
    appToast(`Venda de ${money(sale.total)} registrada!`);
  };

  const openNewProduct = () => {
    setEditing(null);
    setName(''); setDescription(''); setPrice(''); setCost(''); setStock('0'); setCategory('Finalizadores'); setSku(''); setImageUrl(''); setActive(true); setPublicVisible(true);
    setCatalogModal(true);
  };

  const openEditProduct = (product: Product) => {
    setEditing(product);
    setName(product.name); setDescription(product.description || ''); setPrice(String(product.price)); setCost(product.cost ? String(product.cost) : ''); setStock(String(product.stock || 0)); setCategory(product.category || 'Geral'); setSku(product.sku || ''); setImageUrl(product.image_url || ''); setActive(product.active !== false); setPublicVisible(product.public_visible !== false);
    setCatalogModal(true);
  };

  const saveProduct = (event: React.FormEvent) => {
    event.preventDefault();
    const parsedPrice = Number(price.replace(',', '.'));
    const parsedCost = Number(cost.replace(',', '.'));
    const parsedStock = Math.max(0, Math.floor(Number(stock || 0)));
    if (!name.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) return;

    if (editing) {
      setProducts((current) => current.map((product) => product.id === editing.id ? {
        ...product,
        name: name.trim(), description: description.trim() || undefined, price: parsedPrice,
        cost: Number.isFinite(parsedCost) && parsedCost >= 0 ? parsedCost : undefined,
        stock: parsedStock, category: category.trim() || 'Geral', sku: sku.trim() || undefined,
        image_url: imageUrl.trim() || undefined, active, public_visible: publicVisible,
      } : product));
    } else {
      setProducts((current) => [{
        id: `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        org_id: org.id,
        name: name.trim(), description: description.trim() || undefined, price: parsedPrice,
        cost: Number.isFinite(parsedCost) && parsedCost >= 0 ? parsedCost : undefined,
        stock: parsedStock, category: category.trim() || 'Geral', sku: sku.trim() || undefined,
        image_url: imageUrl.trim() || undefined, active, public_visible: publicVisible,
      }, ...current]);
    }
    setCatalogModal(false);
    appToast(editing ? 'Produto atualizado!' : 'Produto cadastrado!');
  };

  const deleteProduct = async (product: Product) => {
    if (!await appConfirm(`Excluir o produto “${product.name}”? O histórico das vendas será preservado.`, { danger: true })) return;
    setProducts((current) => current.filter((item) => item.id !== product.id));
    setCart((current) => { const next = { ...current }; delete next[product.id]; return next; });
    appToast('Produto removido.');
  };

  const completePublicOrder = (sale: ProductSale) => {
    const method = orderPayments[sale.id] || sale.payment_method || 'pix';
    const nowIso = new Date().toISOString();
    setProductSales((current) => current.map((item) => item.id === sale.id ? { ...item, status: 'completed', payment_method: method, completed_at: nowIso } : item));
    appToast('Pedido do site concluído!');
  };

  const cancelPublicOrder = async (sale: ProductSale) => {
    if (!await appConfirm('Cancelar este pedido e devolver os itens ao estoque?', { danger: true })) return;
    setProducts((current) => current.map((product) => {
      const reserved = sale.items.find((item) => item.product_id === product.id);
      return reserved ? { ...product, stock: Number(product.stock || 0) + reserved.quantity } : product;
    }));
    setProductSales((current) => current.map((item) => item.id === sale.id ? { ...item, status: 'canceled', canceled_at: new Date().toISOString() } : item));
    appToast('Pedido cancelado e itens devolvidos ao estoque.');
  };

  return (
    <div className="app-view products-workspace space-y-5 sm:space-y-6 animate-fadeIn">
      <GlassCard
        material="clear"
        tint={0.84}
        blur={4}
        className="!rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--app-text-primary)] flex items-center gap-2.5"><Boxes className="w-6 h-6 text-[var(--brand-accent-text)]" strokeWidth={2.25} />Produtos Físicos & Estoque</h2>
          <p className="text-xs sm:text-sm text-[var(--app-text-muted)] mt-1">Venda no balcão, controle estoque e publique sua vitrine no site do cliente. Serviços continuam separados.</p>
        </div>
        <GlassButton onClick={openNewProduct} material="tinted" size="md" className="!h-auto !min-h-11 !px-4 !py-2.5 bg-[var(--brand-color)] text-[var(--brand-contrast-color)] hover:brightness-105 !rounded-[12px] !text-xs !font-black !gap-2 shrink-0"><PackagePlus className="w-4 h-4" strokeWidth={2.5} />Novo produto</GlassButton>
      </GlassCard>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5"><p className="text-[10px] uppercase tracking-widest text-[var(--app-text-muted)] font-semibold">Produtos ativos</p><p className="text-2xl sm:text-3xl font-black text-[var(--app-text-primary)] mt-1 font-mono">{activeProducts.length}</p></div>
        <div className="stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5" style={{ animationDelay: '30ms' }}><p className="text-[10px] uppercase tracking-widest text-[var(--app-text-muted)] font-semibold">Estoque baixo</p><p className={`text-2xl sm:text-3xl font-black mt-1 font-mono ${lowStockCount ? 'text-amber-500' : 'text-[var(--app-text-primary)]'}`}>{lowStockCount}</p></div>
        <div className="stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5" style={{ animationDelay: '60ms' }}><p className="text-[10px] uppercase tracking-widest text-[var(--app-text-muted)] font-semibold">Pedidos do site</p><p className="text-2xl sm:text-3xl font-black text-[var(--app-text-primary)] mt-1 font-mono">{pendingOrders.length}</p></div>
        <div className="stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5" style={{ animationDelay: '90ms' }}><p className="text-[10px] uppercase tracking-widest text-[var(--app-text-muted)] font-semibold">Vendas hoje</p><p className="text-xl sm:text-2xl font-black text-[var(--brand-accent-text)] mt-1 font-mono truncate">{money(todayRevenue)}</p></div>
      </div>

      <div role="tablist" aria-label="Visualizações de produtos" className="flex flex-wrap gap-1.5 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-1.5">
        {([
          ['sell', 'Venda rápida', ShoppingCart],
          ['catalog', 'Catálogo & estoque', Boxes],
          ['orders', `Pedidos do site${pendingOrders.length ? ` (${pendingOrders.length})` : ''}`, Globe2],
        ] as const).map(([id, label, Icon]) => {
          const isSelected = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setMode(id)}
              className={`min-h-10 shrink-0 px-3.5 py-2 rounded-[12px] text-xs font-bold flex items-center gap-2 transition-all active:scale-95 border ${
                isSelected
                  ? 'bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)] border-[var(--brand-color)]'
                  : 'border-transparent text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] hover:bg-[var(--app-support-soft)]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[var(--brand-accent-text)]' : ''}`} strokeWidth={isSelected ? 2.5 : 2} />
              {label}
            </button>
          );
        })}
      </div>

      {mode === 'sell' && (
        <div className="products-sell-layout">
          <div className="min-w-0 rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 space-y-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--app-text-muted)]" strokeWidth={2} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar produto, categoria ou SKU" placeholder="Buscar produto, categoria ou SKU..." className="w-full rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] pl-10 pr-10 py-2.5 text-xs sm:text-sm text-[var(--app-text-primary)] focus:outline-none focus:border-[var(--brand-color)]" />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Limpar busca de produtos" className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)]">
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              )}
            </div>
            {filteredProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--app-text-muted)] space-y-3">
                <p>{query.trim() ? 'Nenhum produto encontrado para essa busca.' : 'Nenhum produto disponível para venda.'}</p>
                {query.trim() && (
                  <button type="button" onClick={() => setQuery('')} className="min-h-10 rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] px-4 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-support-soft)]">
                    Limpar busca
                  </button>
                )}
              </div>
            ) : (
              <div className="products-catalog-grid">{filteredProducts.map((product, index) => {
                const qty = cart[product.id] || 0;
                const soldOut = Number(product.stock || 0) <= 0;
                const atLimit = qty >= Number(product.stock || 0);
                return <div key={product.id} style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }} className={`stagger-item min-w-0 rounded-[16px] border bg-[var(--app-surface-dark)] p-3 flex flex-col justify-between gap-2.5 transition-colors ${qty > 0 ? 'border-[var(--brand-color)]' : 'border-[var(--app-border-color)] hover:border-[var(--brand-color)]'}`}>
                  <button
                    type="button"
                    disabled={soldOut || atLimit}
                    onClick={() => changeCart(product, 1)}
                    aria-label={soldOut ? `${product.name} sem estoque` : `Adicionar 1 unidade de ${product.name}`}
                    className="w-full text-left disabled:cursor-not-allowed group"
                  >
                    <div className="aspect-[4/3] rounded-[10px] overflow-hidden bg-white dark:bg-slate-900 border border-[var(--app-border-color)] flex items-center justify-center product-image-card">{product.image_url ? <img src={product.image_url} alt={product.name} className="w-full h-full object-cover product-image-multiply transition-transform duration-200 group-hover:scale-[1.03]" /> : <ImageIcon className="w-8 h-8 text-slate-400" />}</div>
                    <div className="min-w-0 mt-2.5">
                      <p className="text-[10px] text-[var(--app-text-muted)] uppercase tracking-wider truncate font-semibold">{product.category}</p>
                      <h3 className="font-bold text-[var(--app-text-primary)] truncate mt-0.5 text-sm">{product.name}</h3>
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mt-2">
                        <span className="text-[var(--brand-accent-text)] font-black font-mono text-sm whitespace-nowrap shrink-0">{money(product.price)}</span>
                        <span className={`text-[10px] font-bold whitespace-nowrap shrink-0 ${soldOut ? 'text-rose-500' : Number(product.stock) <= 3 ? 'text-amber-500' : 'text-[var(--app-text-muted)]'}`}>{soldOut ? 'Sem estoque' : `${product.stock} un.`}</span>
                      </div>
                    </div>
                  </button>
                  <div className="grid grid-cols-3 items-center gap-1 rounded-[10px] bg-[var(--app-surface-color)] border border-[var(--app-border-color)] p-1">
                    <button type="button" aria-label={`Diminuir quantidade de ${product.name}`} disabled={!qty} onClick={() => changeCart(product, -1)} className="h-9 w-full rounded-[7px] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] disabled:opacity-30 flex items-center justify-center hover:bg-[var(--app-support-soft)] transition-colors"><Minus className="w-3.5 h-3.5" strokeWidth={2.25} /></button>
                    <span className="font-black text-[var(--app-text-primary)] font-mono text-xs text-center tabular-nums">{qty}</span>
                    <button type="button" aria-label={`Aumentar quantidade de ${product.name}`} disabled={soldOut || atLimit} onClick={() => changeCart(product, 1)} className="h-9 w-full rounded-[7px] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] disabled:opacity-30 flex items-center justify-center hover:brightness-95 transition-colors"><Plus className="w-3.5 h-3.5" strokeWidth={2.5} /></button>
                  </div>
                </div>;
              })}</div>
            )}
          </div>

          <div className="min-w-0 rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 h-fit xl:sticky xl:top-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-black text-[var(--app-text-primary)] flex items-center gap-2 text-sm"><ShoppingCart className="w-4 h-4 text-[var(--brand-accent-text)]" strokeWidth={2.25} />Venda atual</h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--app-text-muted)] font-mono">{cartItems.reduce((s, i) => s + i.quantity, 0)} itens</span>
                {cartItems.length > 0 && (
                  <button type="button" onClick={() => setCart({})} className="text-[11px] font-bold text-rose-400 hover:text-rose-300 underline underline-offset-2">
                    Limpar
                  </button>
                )}
              </div>
            </div>
            {cartItems.length === 0 ? <div className="rounded-[14px] border border-dashed border-[var(--app-border-color)] p-5 text-center text-xs text-[var(--app-text-muted)]">Adicione produtos ao lado para registrar uma venda.</div> : <div className="space-y-2 max-h-60 overflow-y-auto pr-1">{cartItems.map((item) => {
              const sourceProduct = products.find((p) => p.id === item.product_id);
              const maxStock = Number(sourceProduct?.stock || 0);
              return (
                <div key={item.product_id} className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--app-surface-dark)] border border-[var(--app-border-color)] px-3 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[var(--app-text-primary)] truncate">{item.name}</p>
                    <p className="text-[var(--app-text-muted)] font-mono">{money(item.price * item.quantity)}</p>
                  </div>
                  {sourceProduct && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" aria-label={`Remover 1 ${item.name}`} onClick={() => changeCart(sourceProduct, -1)} className="h-7 w-7 rounded-lg bg-[var(--app-surface-color)] border border-[var(--app-border-color)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] flex items-center justify-center"><Minus className="w-3 h-3" /></button>
                      <span className="w-5 text-center font-mono font-bold text-[var(--app-text-primary)] tabular-nums">{item.quantity}</span>
                      <button type="button" aria-label={`Adicionar 1 ${item.name}`} disabled={item.quantity >= maxStock} onClick={() => changeCart(sourceProduct, 1)} className="h-7 w-7 rounded-lg bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] disabled:opacity-30 flex items-center justify-center"><Plus className="w-3 h-3" /></button>
                      <button type="button" aria-label={`Remover ${item.name} da venda`} onClick={() => setCart((current) => { const next = { ...current }; delete next[item.product_id]; return next; })} className="h-7 w-7 rounded-lg text-rose-400 hover:bg-rose-500/10 flex items-center justify-center"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
              );
            })}</div>}
            <div className="grid grid-cols-1 gap-2"><input value={customerName} onChange={(e) => setCustomerName(e.target.value)} aria-label="Nome do cliente (opcional)" placeholder="Cliente (opcional)" className="rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] px-3 py-2.5 text-xs text-[var(--app-text-primary)] focus:outline-none focus:border-[var(--brand-color)]" /><input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} aria-label="WhatsApp do cliente (opcional)" placeholder="WhatsApp (opcional)" className="rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] px-3 py-2.5 text-xs text-[var(--app-text-primary)] focus:outline-none focus:border-[var(--brand-color)]" /></div>
            <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2">{([
              ['pix', 'Pix', QrCode], ['cash', 'Dinheiro', Banknote], ['credit', 'Crédito', CreditCard], ['debit', 'Débito', WalletCards],
            ] as const).map(([id, label, Icon]) => {
              const isSelected = paymentMethod === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setPaymentMethod(id)}
                  className={`min-h-11 rounded-[12px] border px-3 py-2 text-xs font-bold flex items-center gap-2 transition-colors active:scale-95 ${
                    isSelected
                      ? 'border-[var(--brand-color)] bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)]'
                      : 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  <span className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center shrink-0 ${isSelected ? 'border-[var(--brand-color)]' : 'border-[var(--app-border-strong)]'}`}>
                    {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-color)]" />}
                  </span>
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[var(--brand-accent-text)]' : ''}`} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}</div>
            <div className="border-t border-[var(--app-border-color)] pt-4 flex items-end justify-between gap-3"><div className="min-w-0"><p className="text-[10px] uppercase tracking-widest text-[var(--app-text-muted)] font-semibold">Total</p><p className="text-2xl font-black text-[var(--brand-accent-text)] font-mono truncate">{money(cartTotal)}</p></div><button disabled={!cartItems.length} onClick={finalizeSale} className="shrink-0 min-h-11 px-4 py-2.5 rounded-[12px] text-xs font-black transition-all active:scale-95 border border-transparent bg-[var(--brand-color)] text-[var(--brand-contrast-color)] hover:brightness-105 disabled:border-[var(--app-border-color)] disabled:bg-[var(--app-surface-elevated)] disabled:text-[var(--app-text-muted)]">Finalizar venda</button></div>
          </div>
        </div>
      )}

      {mode === 'catalog' && (
        <div className="rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 space-y-4">
          {products.length > 0 && (
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--app-text-muted)]" strokeWidth={2} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Filtrar catálogo por nome, categoria ou SKU" placeholder="Buscar no catálogo por nome, categoria ou SKU..." className="w-full rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] pl-10 pr-10 py-2.5 text-xs sm:text-sm text-[var(--app-text-primary)] focus:outline-none focus:border-[var(--brand-color)]" />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Limpar busca do catálogo" className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-support-soft)] hover:text-[var(--app-text-primary)]">
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              )}
            </div>
          )}
          {products.length === 0 ? (
            <div className="p-10 text-center"><Boxes className="w-10 h-10 text-[var(--app-text-muted)] mx-auto" /><p className="font-bold text-[var(--app-text-primary)] mt-3">Nenhum produto cadastrado</p><button onClick={openNewProduct} className="mt-4 px-4 py-2.5 bg-[var(--brand-color)] text-[var(--brand-contrast-color)] rounded-[12px] text-xs font-black hover:brightness-105 transition-all">Cadastrar primeiro produto</button></div>
          ) : filteredCatalog.length === 0 ? (
            <div className="p-10 text-center space-y-3"><p className="font-bold text-[var(--app-text-primary)]">Nenhum produto encontrado.</p><button type="button" onClick={() => setQuery('')} className="min-h-10 rounded-[12px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] px-4 text-xs font-bold text-[var(--app-text-primary)]">Limpar busca</button></div>
          ) : (
            <div className="products-catalog-grid products-catalog-grid--wide">{filteredCatalog.map((product, index) => <div key={product.id} style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }} className={`stagger-item min-w-0 rounded-[16px] border p-3.5 transition-colors flex flex-col justify-between ${product.active !== false ? 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] hover:border-[var(--brand-color)]' : 'border-[var(--app-border-color)] bg-[var(--app-surface-dark)] opacity-60'}`}>
            <div>
              <div className="flex gap-3"><div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[10px] overflow-hidden bg-white dark:bg-slate-900 border border-[var(--app-border-color)] flex items-center justify-center shrink-0 product-image-card">{product.image_url ? <img src={product.image_url} alt={product.name} className="w-full h-full object-cover product-image-multiply" /> : <Boxes className="w-6 h-6 text-slate-400" />}</div><div className="min-w-0 flex-1"><p className="text-[10px] text-[var(--app-text-muted)] uppercase tracking-widest truncate font-semibold">{product.category}</p><h3 className="font-bold text-[var(--app-text-primary)] truncate text-sm">{product.name}</h3><p className="text-[var(--brand-accent-text)] font-mono font-black mt-1">{money(product.price)}</p></div></div>
              <div className="grid grid-cols-3 gap-1.5 mt-3 text-center"><div className="rounded-[10px] bg-[var(--app-surface-color)] border border-[var(--app-border-color)] p-2"><p className="text-[9px] text-[var(--app-text-muted)] font-semibold">Estoque</p><p className={`font-black font-mono text-xs ${Number(product.stock) <= 3 ? 'text-amber-500' : 'text-[var(--app-text-primary)]'}`}>{product.stock}</p></div><div className="rounded-[10px] bg-[var(--app-surface-color)] border border-[var(--app-border-color)] p-2"><p className="text-[9px] text-[var(--app-text-muted)] font-semibold">Site</p><p className={`text-[10px] font-black ${product.public_visible !== false ? 'text-[var(--brand-accent-text)]' : 'text-[var(--app-text-muted)]'}`}>{product.public_visible !== false ? 'Visível' : 'Oculto'}</p></div><div className="rounded-[10px] bg-[var(--app-surface-color)] border border-[var(--app-border-color)] p-2"><p className="text-[9px] text-[var(--app-text-muted)] font-semibold">Status</p><p className={`text-[10px] font-black ${product.active !== false ? 'text-[var(--app-text-primary)]' : 'text-[var(--app-text-muted)]'}`}>{product.active !== false ? 'Ativo' : 'Inativo'}</p></div></div>
              {Number(product.stock) <= 3 && product.active !== false && <p className="mt-3 text-[10px] text-amber-500 flex items-center gap-1.5 font-semibold"><AlertTriangle className="w-3.5 h-3.5" />Estoque baixo</p>}
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--app-border-color)] flex justify-end gap-1.5"><button onClick={() => openEditProduct(product)} aria-label={`Editar ${product.name}`} className="p-2 rounded-[10px] bg-[var(--app-surface-color)] border border-[var(--app-border-color)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)] hover:bg-[var(--app-support-soft)] transition-colors min-w-[40px] min-h-[40px] inline-flex items-center justify-center"><Pencil className="w-4 h-4" /></button><button onClick={() => deleteProduct(product)} aria-label={`Excluir ${product.name}`} className="p-2 rounded-[10px] bg-rose-500/10 border border-rose-500/20 text-rose-500 hover:bg-rose-500/20 transition-colors min-w-[40px] min-h-[40px] inline-flex items-center justify-center"><Trash2 className="w-4 h-4" /></button></div>
          </div>)}</div>
          )}
        </div>
      )}

      {mode === 'orders' && (
        <div className="space-y-3">
          {pendingOrders.length === 0 ? <div className="rounded-3xl border border-dashed border-slate-700 p-10 text-center"><Globe2 className="w-10 h-10 text-slate-700 mx-auto" /><p className="font-bold text-white mt-3">Nenhum pedido pendente do site</p><p className="text-xs text-slate-500 mt-1">Quando um cliente comprar na página pública, o pedido aparecerá aqui e o estoque será reservado.</p></div> : pendingOrders.map((sale) => <div key={sale.id} className="booking-card rounded-3xl border border-cyan-400/20 bg-[#121B2E] p-5 shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4"><div><div className="flex items-center gap-2"><span className="rounded-full bg-cyan-400/10 text-cyan-200 border border-cyan-400/20 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider">Pedido do site</span><span className="text-[10px] text-slate-400 font-mono">{sale.date} • {sale.time}</span></div><h3 className="font-black text-white text-base mt-2">{sale.customer_name || 'Cliente'}</h3><p className="text-xs text-slate-400">{sale.customer_phone || 'Sem telefone'}</p></div><div className="text-left lg:text-right"><p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Total</p><p className="text-2xl font-black text-emerald-400 font-mono">{money(sale.total)}</p></div></div>
            <div className="mt-4 grid md:grid-cols-2 gap-2">{sale.items.map((item) => <div key={`${sale.id}-${item.product_id}`} className="rounded-xl bg-slate-950/60 border border-slate-800 px-3 py-2.5 flex justify-between text-xs"><span className="text-white">{item.quantity}× {item.name}</span><span className="font-mono text-slate-300">{money(item.price * item.quantity)}</span></div>)}</div>
            <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-end"><select value={orderPayments[sale.id] || sale.payment_method || 'pix'} onChange={(e) => setOrderPayments((current) => ({ ...current, [sale.id]: e.target.value as PaymentMethod }))} className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"><option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="credit">Crédito</option><option value="debit">Débito</option></select><button onClick={() => cancelPublicOrder(sale)} className="rounded-xl border border-rose-800/40 bg-rose-950/25 px-4 py-2 text-xs font-black text-rose-300 flex items-center justify-center gap-2 hover:bg-rose-900/40 transition-colors"><Ban className="w-4 h-4" />Cancelar</button><button onClick={() => completePublicOrder(sale)} className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-black text-slate-950 flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"><PackageCheck className="w-4 h-4" />Concluir venda</button></div>
          </div>)}
        </div>
      )}

      {catalogModal && (
        <Modal label="Cadastro de produto" onClose={() => setCatalogModal(false)} className="fixed inset-0 z-[220] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) setCatalogModal(false); }}>
          <div className="modal-shell-fixed w-full sm:max-w-2xl max-h-[92dvh] rounded-3xl border border-slate-700 bg-[#0d1729] shadow-2xl">
            <div className="modal-static-header sticky top-0 z-10 bg-[#0d1729]/95 backdrop-blur-xl border-b border-slate-800 px-5 py-4 flex items-center justify-between"><div><p className="text-[10px] uppercase tracking-widest text-emerald-400 font-bold">Produto físico</p><h3 className="text-lg sm:text-xl font-black text-white mt-0.5">{editing ? 'Editar produto' : 'Novo produto'}</h3></div><button aria-label="Fechar janela" type="button" onClick={() => setCatalogModal(false)} className="p-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white min-w-[44px] min-h-[44px] inline-flex items-center justify-center"><X className="w-4 h-4" /></button></div>
            <form onSubmit={saveProduct} className="flex min-h-0 flex-1 flex-col">
              <div className="modal-scroll-body p-5 grid sm:grid-cols-2 gap-4">
                <label className="sm:col-span-2 text-xs text-slate-300 font-semibold">Nome *<input required value={name} onChange={(e) => setName(e.target.value)} placeholder={term.isSalon ? 'Ex: Máscara de hidratação intensa' : 'Ex: Pomada efeito matte'} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500" /></label>
                <label className="text-xs text-slate-300 font-semibold">Preço de venda *<input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white font-mono focus:outline-none focus:border-emerald-500" /></label>
                <label className="text-xs text-slate-300 font-semibold">Custo (opcional)<input type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white font-mono focus:outline-none focus:border-emerald-500" /></label>
                <label className="text-xs text-slate-300 font-semibold">Estoque<input type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white font-mono focus:outline-none focus:border-emerald-500" /></label>
                <label className="text-xs text-slate-300 font-semibold">Categoria<input value={category} onChange={(e) => setCategory(e.target.value)} placeholder={term.isSalon ? 'Ex: Tratamentos capilares' : 'Ex: Pomadas'} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500" /></label>
                <label className="text-xs text-slate-300 font-semibold">SKU / Código<input value={sku} onChange={(e) => setSku(e.target.value)} placeholder={term.isSalon ? 'HID-001' : 'POM-001'} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white font-mono focus:outline-none focus:border-emerald-500" /></label>
                <label className="text-xs text-slate-300 font-semibold">URL da foto<input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white font-mono focus:outline-none focus:border-emerald-500" /></label>
                <label className="sm:col-span-2 text-xs text-slate-300 font-semibold">Descrição<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Descrição curta para a vitrine pública" className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white resize-none focus:outline-none focus:border-emerald-500" /></label>
                <button type="button" role="switch" aria-checked={active} onClick={() => setActive((value) => !value)} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex items-center justify-between"><span className="text-xs font-bold text-white">Produto ativo</span><span className={`w-10 h-5 rounded-full p-0.5 ${active ? 'bg-emerald-500' : 'bg-slate-700'}`}><span className={`block w-4 h-4 bg-white rounded-full transition-transform ${active ? 'translate-x-5' : ''}`} /></span></button>
                <button type="button" role="switch" aria-checked={publicVisible} onClick={() => setPublicVisible((value) => !value)} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex items-center justify-between"><span className="text-xs font-bold text-white">Mostrar no site público</span><span className={`w-10 h-5 rounded-full p-0.5 ${publicVisible ? 'bg-cyan-500' : 'bg-slate-700'}`}><span className={`block w-4 h-4 bg-white rounded-full transition-transform ${publicVisible ? 'translate-x-5' : ''}`} /></span></button>
              </div>
              <div className="modal-static-footer sticky bottom-0 bg-[#0d1729]/96 backdrop-blur-xl border-t border-slate-800 p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] flex gap-2 justify-end"><button type="button" onClick={() => setCatalogModal(false)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-bold text-slate-300 hover:bg-slate-700">Cancelar</button><button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-2 shadow-sm active:scale-95"><CheckCircle2 className="w-4 h-4" />Salvar produto</button></div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
};
