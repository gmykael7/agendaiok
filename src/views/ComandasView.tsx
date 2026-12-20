import { appConfirm, appToast } from '../components/common/ConfirmDialog';
import React, { useMemo, useState } from 'react';
import { Banknote, Check, ClipboardList, CreditCard, Minus, Plus, QrCode, Search, Trash2, UserRound, X } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { GlassButton, GlassCard } from '../components/liquid-glass';
import type { Barber, Client, CommandProductItem, CommandServiceItem, Organization, Product, Service, ServiceCommand } from '../types';

type PaymentMethod = 'pix' | 'credit' | 'debit' | 'cash';

interface Props {
  org: Organization;
  commands: ServiceCommand[];
  setCommands: React.Dispatch<React.SetStateAction<ServiceCommand[]>>;
  services: Service[];
  products: Product[];
  clients: Client[];
  barbers: Barber[];
  onCloseCommand: (command: ServiceCommand) => void;
}

const money = (value: number) => `R$ ${Number(value || 0).toFixed(2).replace('.', ',')}`;
const commandTotal = (command: Pick<ServiceCommand, 'service_items' | 'product_items'>) =>
  command.service_items.reduce((sum, item) => sum + Number(item.price || 0), 0)
  + command.product_items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);

const paymentOptions: Array<{ id: PaymentMethod; label: string; Icon: typeof QrCode }> = [
  { id: 'pix', label: 'Pix', Icon: QrCode },
  { id: 'cash', label: 'Dinheiro', Icon: Banknote },
  { id: 'credit', label: 'Crédito', Icon: CreditCard },
  { id: 'debit', label: 'Débito', Icon: CreditCard },
];

export function ComandasView({ org, commands, setCommands, services, products, clients, barbers, onCloseCommand }: Props) {
  const [editing, setEditing] = useState<ServiceCommand | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [barberId, setBarberId] = useState('');
  const [notes, setNotes] = useState('');
  const [serviceItems, setServiceItems] = useState<CommandServiceItem[]>([]);
  const [productItems, setProductItems] = useState<CommandProductItem[]>([]);
  const [payment, setPayment] = useState<PaymentMethod>('pix');

  const visibleCommands = useMemo(() => commands
    .filter(command => showHistory ? command.status !== 'open' : command.status === 'open')
    .filter(command => `${command.client_name} ${command.client_phone || ''} ${command.barber_name || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => String(b.opened_at).localeCompare(String(a.opened_at))), [commands, query, showHistory]);
  const activeServices = useMemo(() => services.filter(item => item.active !== false), [services]);
  const activeProducts = useMemo(() => products.filter(item => item.active !== false && Number(item.stock || 0) > 0), [products]);
  const total = commandTotal({ service_items: serviceItems, product_items: productItems });

  const startNew = () => {
    setEditing(null); setClientName(''); setClientPhone(''); setBarberId(barbers.find(item => item.active !== false)?.id || '');
    setNotes(''); setServiceItems([]); setProductItems([]); setPayment('pix'); setIsEditorOpen(true);
  };
  const openEditor = (command: ServiceCommand) => {
    setEditing(command); setClientName(command.client_name); setClientPhone(command.client_phone || ''); setBarberId(command.barber_id || '');
    setNotes(command.notes || ''); setServiceItems(command.service_items); setProductItems(command.product_items); setPayment(command.payment_method || 'pix'); setIsEditorOpen(true);
  };
  const toggleService = (service: Service) =>
    setServiceItems(current =>
      current.some(item => item.service_id === service.id)
        ? current.filter(item => item.service_id !== service.id)
        : [...current, { service_id: service.id, name: service.name, price: Number(service.price || 0), duration_minutes: Number(service.duration_minutes || 30) }],
    );
  const changeProduct = (product: Product, delta: number) => setProductItems(current => {
    const found = current.find(item => item.product_id === product.id);
    const nextQuantity = Math.max(0, Math.min(Number(product.stock || 0), Number(found?.quantity || 0) + delta));
    if (!nextQuantity) return current.filter(item => item.product_id !== product.id);
    const item: CommandProductItem = { product_id: product.id, name: product.name, price: Number(product.price || 0), cost: Number(product.cost || 0), quantity: nextQuantity };
    return found ? current.map(currentItem => currentItem.product_id === product.id ? item : currentItem) : [...current, item];
  });
  const resetEditor = () => {
    setEditing(null);
    setClientName('');
    setIsEditorOpen(false);
  };
  const buildCommandDraft = (status: ServiceCommand['status']): ServiceCommand => {
    const barber = barbers.find(item => item.id === barberId);
    const now = new Date().toISOString();
    return {
      id: editing?.id || `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      org_id: org.id,
      status,
      client_name: clientName.trim(),
      client_phone: clientPhone.trim() || undefined,
      barber_id: barber?.id,
      barber_name: barber?.full_name,
      notes: notes.trim() || undefined,
      service_items: serviceItems,
      product_items: productItems,
      payment_method: payment,
      opened_at: editing?.opened_at || now,
      closed_at: status === 'closed' ? now : editing?.closed_at,
    };
  };
  const saveDraft = () => {
    if (!clientName.trim()) return;
    const command = buildCommandDraft('open');
    setCommands(current => editing ? current.map(item => item.id === editing.id ? command : item) : [command, ...current]);
    resetEditor();
    appToast(editing ? 'Comanda atualizada!' : 'Comanda salva em aberto!');
  };
  const close = () => {
    if (!clientName.trim() || total <= 0) return;
    const closedCommand = buildCommandDraft('closed');
    if (!editing) {
      setCommands(current => [closedCommand, ...current]);
    }
    onCloseCommand(closedCommand);
    resetEditor();
    appToast('Comanda fechada e recebida!');
  };
  const cancel = async (command: ServiceCommand) => {
    if (!await appConfirm(`Cancelar a comanda de ${command.client_name}?`, { danger: true })) return;
    setCommands(current => current.map(item => item.id === command.id ? { ...item, status: 'canceled', canceled_at: new Date().toISOString() } : item));
    appToast('Comanda cancelada.');
  };

  return <div className="app-view space-y-6 animate-fadeIn">
    <GlassCard
      material="clear"
      tint={0.84}
      blur={4}
      className="!rounded-[24px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[#121B2E] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl"
    >
      <div><h2 className="text-xl sm:text-2xl font-black text-white flex gap-2.5 items-center"><ClipboardList className="w-6 h-6 text-emerald-400" strokeWidth={2.25} />Comandas</h2><p className="text-xs sm:text-sm text-slate-400 mt-1">Serviços e produtos em uma única conta, pronta para fechar no caixa.</p></div>
      <GlassButton onClick={startNew} material="tinted" size="md" icon={<Plus className="w-4 h-4" strokeWidth={2.5} />} iconPosition="start" className="!h-auto !min-h-11 !px-5 !py-3 !rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 !text-xs !font-black !gap-2">Nova comanda</GlassButton>
    </GlassCard>
    <div className="grid grid-cols-2 gap-3"><div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400">Abertas</p><p className="text-2xl font-black text-amber-300 font-mono">{commands.filter(item => item.status === 'open').length}</p></div><div className="rounded-2xl border border-slate-800 bg-slate-950/45 p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400">Em aberto</p><p className="text-2xl font-black text-emerald-300 font-mono">{money(commands.filter(item => item.status === 'open').reduce((sum, item) => sum + commandTotal(item), 0))}</p></div></div>
    <div className="flex flex-col sm:flex-row gap-3">
      <div className="relative flex-1">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" strokeWidth={2} />
        <input value={query} onChange={event => setQuery(event.target.value)} aria-label="Buscar comanda por cliente ou profissional" placeholder="Buscar cliente ou profissional..." className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-10 pr-10 py-3 text-sm text-white focus:outline-none focus:border-emerald-500" />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Limpar busca de comandas" className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        )}
      </div>
      <GlassButton onClick={() => setShowHistory(value => !value)} aria-pressed={showHistory} material="clear" tint={0.7} size="md" pull={false} className="!h-auto !min-h-11 !rounded-full !px-5 !py-3 !text-xs !font-bold border border-[rgb(255_255_255_/_0.12)] bg-slate-900 text-slate-300 hover:text-white transition-colors">{showHistory ? 'Ver abertas' : 'Ver histórico'}</GlassButton>
    </div>
    <div className="grid xl:grid-cols-2 gap-4">{visibleCommands.map(command => <article key={command.id} className="rounded-3xl border border-slate-800 bg-[#121B2E] p-5 shadow-lg"><div className="flex gap-3 justify-between"><div className="min-w-0"><p className="font-black text-white flex items-center gap-2"><UserRound className="w-4 h-4 text-cyan-300" />{command.client_name}</p><p className="text-xs text-slate-500 mt-1">{command.barber_name || 'Profissional não informado'} · {new Date(command.opened_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p></div><span className={`text-[10px] uppercase tracking-wider h-fit rounded-full px-2 py-1 font-bold ${command.status === 'open' ? 'bg-amber-400/10 text-amber-300' : command.status === 'closed' ? 'bg-emerald-400/10 text-emerald-300' : 'bg-rose-400/10 text-rose-300'}`}>{command.status === 'open' ? 'Aberta' : command.status === 'closed' ? 'Fechada' : 'Cancelada'}</span></div><div className="mt-4 space-y-1.5 text-xs text-slate-400">{command.service_items.map(item => <p key={item.service_id}>• {item.name}</p>)}{command.product_items.map(item => <p key={item.product_id}>• {item.quantity}× {item.name}</p>)}{!command.service_items.length && !command.product_items.length && <p>Sem itens adicionados.</p>}</div><div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between"><strong className="text-emerald-300 font-mono">{money(commandTotal(command))}</strong>{command.status === 'open' && <div className="flex gap-2"><button onClick={() => cancel(command)} className="p-2 rounded-lg text-rose-300 hover:bg-rose-500/10 min-w-[44px] min-h-[44px] inline-flex items-center justify-center" aria-label={`Cancelar comanda de ${command.client_name}`}><Trash2 className="w-4 h-4" /></button><button onClick={() => openEditor(command)} className="min-h-11 rounded-lg px-3 py-2 bg-slate-800 text-white text-xs font-bold hover:bg-slate-700">Abrir</button></div>}</div></article>)}</div>
    {!visibleCommands.length && (
      <div className="rounded-3xl border border-dashed border-slate-700 p-10 text-center text-slate-400 text-sm space-y-3">
        <p>{query.trim() ? 'Nenhuma comanda encontrada para essa busca.' : `Nenhuma comanda ${showHistory ? 'no histórico' : 'aberta'}.`}</p>
        {query.trim() && (
          <button type="button" onClick={() => setQuery('')} className="min-h-10 rounded-xl border border-slate-700 bg-slate-900 px-4 text-xs font-bold text-slate-200 hover:bg-slate-800">
            Limpar busca
          </button>
        )}
      </div>
    )}
    {isEditorOpen && <Modal label="Comanda" onClose={resetEditor} className="fixed inset-0 z-[220] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 overflow-hidden"><div className="modal-shell-fixed max-w-5xl w-full max-h-[92dvh] rounded-[24px] bg-slate-900 border border-[rgb(255_255_255/0.12)] shadow-2xl"><div className="modal-static-header p-4 border-b border-slate-800 flex items-center justify-between"><h3 className="font-black text-white">{editing ? 'Editar comanda' : 'Nova comanda'}</h3><button type="button" onClick={resetEditor} aria-label="Fechar janela" className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[12px] text-slate-400 hover:bg-slate-800 hover:text-white"><X className="w-5 h-5" strokeWidth={2} /></button></div><div className="modal-scroll-body p-4 grid lg:grid-cols-[.85fr_1fr_1fr] gap-5"><section className="space-y-3"><label className="block text-xs font-bold text-slate-300">Cliente *<input list="command-clients" value={clientName} onChange={event => { const found = clients.find(item => item.name.toLowerCase() === event.target.value.toLowerCase()); setClientName(event.target.value); if (found) setClientPhone(found.phone); }} placeholder="Nome do cliente" className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white" /></label><datalist id="command-clients">{clients.map(client => <option key={client.id} value={client.name} />)}</datalist><label className="block text-xs font-bold text-slate-300">WhatsApp<input value={clientPhone} onChange={event => setClientPhone(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white" /></label><label className="block text-xs font-bold text-slate-300">Profissional<select value={barberId} onChange={event => setBarberId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white"><option value="">Não informado</option>{barbers.filter(item => item.active !== false).map(barber => <option key={barber.id} value={barber.id}>{barber.full_name}</option>)}</select></label><label className="block text-xs font-bold text-slate-300">Observações<textarea value={notes} onChange={event => setNotes(event.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white resize-none" /></label></section><section><p className="text-xs uppercase tracking-wider font-bold text-cyan-300 mb-3">Serviços (toque para marcar/remover)</p><div className="space-y-2 max-h-72 overflow-y-auto pr-1">{activeServices.map(service => { const isSelected = serviceItems.some(item => item.service_id === service.id); return <button type="button" key={service.id} aria-pressed={isSelected} onClick={() => toggleService(service)} className={`w-full flex items-center justify-between gap-3 text-left rounded-xl border p-3 transition-colors ${isSelected ? 'border-emerald-400/60 bg-emerald-500/10' : 'border-slate-800 bg-slate-950/60 hover:border-cyan-400/40'}`}><span className="text-sm font-bold text-white flex items-center gap-1.5 min-w-0">{isSelected && <Check className="w-4 h-4 text-emerald-300 shrink-0" strokeWidth={2.5} />}<span className="truncate">{service.name}</span></span><span className="text-xs text-emerald-300 font-mono shrink-0">{money(service.price)}</span></button>; })}</div></section><section><p className="text-xs uppercase tracking-wider font-bold text-cyan-300 mb-3">Produtos</p><div className="space-y-2 max-h-72 overflow-y-auto pr-1">{activeProducts.map(product => { const quantity = productItems.find(item => item.product_id === product.id)?.quantity || 0; return <div key={product.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"><div className="flex justify-between gap-2"><span className="text-sm font-bold text-white">{product.name}</span><span className="text-xs text-emerald-300 font-mono shrink-0">{money(product.price)}</span></div><div className="mt-2 flex items-center justify-between"><span className="text-[10px] text-slate-500">{product.stock} em estoque</span><div className="flex items-center gap-2"><button type="button" onClick={() => changeProduct(product, -1)} disabled={!quantity} aria-label={`Remover ${product.name}`} className="p-1.5 rounded-lg bg-slate-800 text-white disabled:opacity-30 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button><span className="w-5 text-center font-mono text-white text-xs">{quantity}</span><button type="button" onClick={() => changeProduct(product, 1)} disabled={quantity >= product.stock} aria-label={`Adicionar ${product.name}`} className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 disabled:opacity-30 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button></div></div></div>; })}</div></section></div><div className="modal-static-footer p-4 border-t border-slate-800"><div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between"><div><p className="text-[10px] uppercase tracking-wider text-slate-400">Total da comanda</p><p className="font-black text-xl text-emerald-300 font-mono">{money(total)}</p></div><div className="grid grid-cols-4 gap-1.5">{paymentOptions.map(({ id, label, Icon }) => <button type="button" key={id} aria-pressed={payment === id} onClick={() => setPayment(id)} className={`rounded-lg px-2 py-2 text-[10px] font-bold ${payment === id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}><Icon className="w-3.5 h-3.5 mx-auto mb-0.5" />{label}</button>)}</div><div className="flex flex-wrap gap-2"><button type="button" onClick={resetEditor} className="min-h-11 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700">Cancelar</button><button type="button" onClick={saveDraft} disabled={!clientName.trim()} className="min-h-11 rounded-xl bg-slate-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40 hover:bg-slate-600">Salvar aberta</button><button type="button" onClick={close} disabled={total <= 0 || !clientName.trim()} className="min-h-11 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-slate-950 disabled:opacity-40 hover:bg-emerald-400">Fechar e receber</button></div></div></div></div></Modal>}
  </div>;
}
