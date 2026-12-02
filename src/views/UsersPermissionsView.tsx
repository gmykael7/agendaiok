import { appConfirm, appToast } from '../components/common/ConfirmDialog';
import { Modal } from "../components/common/Modal";
import React, { useEffect, useMemo, useState } from 'react';
import { Plus, ShieldCheck, Trash2, UserCog, UserRoundCheck, Users, X, Eye, EyeOff, Save } from 'lucide-react';
import { Barber, CurrentUser, Organization, StaffPermissions, StaffRole, StaffUser } from '../types';
import { loadStaffUsers, saveStaffUser } from '../services/cloudSync';
import { getBusinessTerminology } from '../utils/businessType';

const preset = (role: StaffRole): StaffPermissions => role === 'admin'
  ? { dashboard:true, atendimentos:true, agenda:true, caixa:true, clientes:true, relatorios:true, ajustes:true, equipe:true, usuarios:false, products:true }
  : { dashboard:true, atendimentos:true, agenda:true, caixa:false, clientes:true, relatorios:false, ajustes:false, equipe:false, usuarios:false, products:false };

const permissionLabels: Array<[keyof StaffPermissions, string]> = [
  ['dashboard','Início'], ['atendimentos','Atendimentos'], ['agenda','Agenda'], ['caixa','Caixa'],
  ['clientes','Clientes'], ['products','Produtos & vendas'], ['relatorios','Relatórios'], ['ajustes','Ajustes gerais'], ['equipe','Equipe e comissões'], ['usuarios','Usuários e permissões'],
];

export const UsersPermissionsView: React.FC<{ barbers: Barber[]; currentUser?: CurrentUser; org?: Organization }> = ({ barbers, currentUser, org }) => {
  const term = getBusinessTerminology(org);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<StaffRole>('barber');
  const [active, setActive] = useState(true);
  const [barberId, setBarberId] = useState('');
  const [permissions, setPermissions] = useState<StaffPermissions>(preset('barber'));
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    setLoading(true); setError('');
    try { const data = await loadStaffUsers(); setUsers(Array.isArray(data.users) ? data.users : []); }
    catch (e:any) { setError(e.message || 'Falha ao carregar usuários.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);

  const openNew = () => {
    setModalError(''); setEditing(null); setName(''); setEmail(''); setPassword(''); setRole('barber'); setActive(true); setBarberId(''); setPermissions(preset('barber')); setModalOpen(true);
  };
  const openEdit = (user: StaffUser) => {
    setModalError(''); setEditing(user); setName(user.name); setEmail(user.email); setPassword(''); setRole(user.role); setActive(user.active !== false); setBarberId(user.barber_id || ''); setPermissions(user.permissions || preset(user.role)); setModalOpen(true);
  };
  const changeRole = (next: StaffRole) => { setRole(next); setPermissions(preset(next)); if (next !== 'barber') setBarberId(''); };
  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!name.trim() || !email.trim()) return setModalError('Informe nome e e-mail.');
    if (!editing && password.length < 6) return setModalError('A senha inicial precisa ter pelo menos 6 caracteres.');
    if (editing && password && password.length < 6) return setModalError('A nova senha precisa ter pelo menos 6 caracteres.');
    if (role === 'barber' && !barberId) return setModalError(`Vincule o usuário a um ${term.professionalSingularLower} da equipe.`);
    setSaving(true); setModalError('');
    try {
      const result = await saveStaffUser({ action:'save', name:name.trim(), email:email.trim().toLowerCase(), password, role, active, barber_id: barberId || undefined, permissions });
      setUsers(result.users || []); setModalOpen(false);
      appToast(editing ? 'Permissões do usuário atualizadas!' : 'Usuário cadastrado!');
    } catch(e:any) { setModalError(e.message || 'Não foi possível salvar.'); }
    finally { setSaving(false); }
  };
  const remove = async (user: StaffUser) => {
    if (!await appConfirm(`Excluir o acesso de ${user.name}?`, { danger: true })) return;
    try { const result = await saveStaffUser({ action:'delete', email:user.email }); setUsers(result.users || []); appToast('Acesso removido.'); }
    catch(e:any) { setError(e.message || 'Não foi possível excluir.'); }
  };

  const activeCount = useMemo(() => users.filter(u => u.active !== false).length, [users]);

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="rounded-3xl border border-slate-800 bg-[#121B2E] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            Usuários & Permissões
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Crie acessos separados para administradores e {term.professionalPluralLower}, sem compartilhar a senha do proprietário.
          </p>
        </div>
        <button onClick={openNew} className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/10 active:scale-95 shrink-0">
          <Plus className="w-4 h-4" />
          Novo usuário
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="stagger-item booking-card rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:p-5 shadow-sm">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Usuários adicionais</p>
          <p className="text-2xl sm:text-3xl font-black text-white mt-1 font-mono">{users.length}</p>
        </div>
        <div className="stagger-item booking-card rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:p-5 shadow-sm" style={{ animationDelay: '40ms' }}>
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Ativos</p>
          <p className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">{activeCount}</p>
        </div>
        <div className="stagger-item booking-card rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:p-5 col-span-2 sm:col-span-1 shadow-sm" style={{ animationDelay: '80ms' }}>
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Seu acesso</p>
          <p className="text-sm font-bold text-cyan-300 mt-2">{currentUser?.role === 'owner' ? 'Proprietário' : currentUser?.role === 'admin' ? 'Administrador' : term.professionalSingular}</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-800/50 bg-rose-950/30 px-4 py-3 text-xs text-rose-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Fechar aviso de erro" className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-rose-900/40">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {loading ? <div className="text-sm text-slate-400 p-6">Carregando usuários...</div> : users.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-700 p-8 sm:p-12 text-center max-w-md mx-auto space-y-3 shadow-xl bg-[#121B2E]">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
            <Users className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-white text-base">Nenhum usuário adicional</h4>
          <p className="text-xs text-slate-400">O proprietário continua com acesso total. Crie um acesso para sua equipe quando precisar.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {users.map((user, index) => (
            <div key={user.id || user.email} style={{ animationDelay: `${index * 40}ms` }} className="stagger-item booking-card rounded-3xl border border-slate-800 bg-[#10192b] p-5 sm:p-6 shadow-md hover:border-emerald-500/40 transition-all">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-black text-white truncate text-base">{user.name}</p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{user.email}</p>
                </div>
                <span className={`text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full border ${user.active !== false ? 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25' : 'bg-rose-400/10 text-rose-300 border-rose-400/25'}`}>
                  {user.active !== false ? 'Ativo' : 'Desativado'}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs">
                <UserRoundCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-slate-300 font-semibold">{user.role === 'admin' ? 'Administrador' : term.professionalSingular}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {permissionLabels.filter(([key]) => user.permissions?.[key]).slice(0, 5).map(([key, label]) => (
                  <span key={key} className="text-[9px] px-2.5 py-1 rounded-lg bg-slate-950 text-slate-300 border border-slate-800">
                    {label}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex gap-2 pt-3 border-t border-slate-800/80">
                <button onClick={() => openEdit(user)} className="flex-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors active:scale-95">
                  <UserCog className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button type="button" onClick={() => remove(user)} aria-label={`Excluir acesso de ${user.name}`} className="px-3 py-2 rounded-xl bg-rose-950/30 hover:bg-rose-900/40 border border-rose-800/30 text-rose-300 transition-colors active:scale-95 min-w-[44px] min-h-[44px] inline-flex items-center justify-center">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <Modal label="Cadastro de usuário" onClose={() => setModalOpen(false)} className="fixed inset-0 z-[220] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="modal-shell-fixed w-full max-w-xl max-h-[92dvh] rounded-[24px] border border-[rgb(255_255_255/0.12)] bg-[#0d1729] shadow-2xl">
            <div className="modal-static-header flex items-center justify-between border-b border-slate-800 p-4 sm:p-5 bg-[#0d1729]">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-emerald-400 font-bold">Acesso da equipe</p>
                <h4 className="text-lg sm:text-xl font-black text-white mt-0.5">{editing ? 'Editar usuário' : 'Novo usuário'}</h4>
              </div>
              <button type="button" aria-label="Fechar janela" onClick={() => setModalOpen(false)} className="p-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white min-w-[44px] min-h-[44px] inline-flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
              <div className="modal-scroll-body p-4 sm:p-6 space-y-4">
                {modalError && (
                  <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                    {modalError}
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="text-xs text-slate-300 font-semibold">Nome *
                    <input required value={name} onChange={e => setName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-500" />
                  </label>
                  <label className="text-xs text-slate-300 font-semibold">E-mail *
                    <input required type="email" value={email} disabled={!!editing} onChange={e => setEmail(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-white disabled:opacity-60 focus:outline-none focus:border-emerald-500" />
                  </label>
                  <label className="text-xs text-slate-300 font-semibold sm:col-span-2">{editing ? 'Nova senha (deixe vazio para manter)' : 'Senha inicial * (mín. 6 caracteres)'}
                    <div className="relative mt-1.5">
                      <input type={showPassword ? 'text' : 'password'} required={!editing} minLength={editing && !password ? undefined : 6} value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 pr-12 text-white focus:outline-none focus:border-emerald-500" />
                      <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-400 hover:text-white">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1" role="radiogroup" aria-label="Nível de acesso">
                  <button type="button" role="radio" aria-checked={role === 'admin'} onClick={() => changeRole('admin')} className={`p-3.5 rounded-2xl border text-left transition-all ${role === 'admin' ? 'border-emerald-500/40 bg-emerald-500/10 shadow-sm' : 'border-slate-800 bg-slate-950/50'}`}>
                    <p className="font-bold text-white text-sm">Administrador</p>
                    <p className="text-[10px] text-slate-400 mt-1">Gestão quase completa.</p>
                  </button>
                  <button type="button" role="radio" aria-checked={role === 'barber'} onClick={() => changeRole('barber')} className={`p-3.5 rounded-2xl border text-left transition-all ${role === 'barber' ? 'border-emerald-500/40 bg-emerald-500/10 shadow-sm' : 'border-slate-800 bg-slate-950/50'}`}>
                    <p className="font-bold text-white text-sm">{term.professionalSingular}</p>
                    <p className="text-[10px] text-slate-400 mt-1">Operação restrita.</p>
                  </button>
                </div>
                {role === 'barber' && (
                  <label className="block text-xs text-slate-300 font-semibold">
                    Profissional vinculado *
                    <select required value={barberId} onChange={e => setBarberId(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-500">
                      <option value="">Selecione...</option>
                      {barbers.filter(b => b.active !== false).map(b => (
                        <option key={b.id} value={b.id}>{b.full_name}</option>
                      ))}
                    </select>
                  </label>
                )}
                <div>
                  <p className="text-xs font-bold text-white mb-2">Permissões</p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {permissionLabels.map(([key, label]) => (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(permissions[key])}
                        key={key}
                        onClick={() => setPermissions(prev => ({ ...prev, [key]: !prev[key] }))}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-all ${permissions[key] ? 'border-emerald-400/35 bg-emerald-400/10 text-white shadow-sm' : 'border-slate-800 bg-slate-950/50 text-slate-400'}`}
                      >
                        <span className="font-semibold">{label}</span>
                        <span className={`w-8 h-4 rounded-full p-0.5 transition-colors ${permissions[key] ? 'bg-emerald-500' : 'bg-slate-700'}`}>
                          <span className={`block w-3 h-3 bg-white rounded-full transition-transform ${permissions[key] ? 'translate-x-4' : ''}`} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" role="switch" aria-checked={active} onClick={() => setActive(v => !v)} className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-slate-800 bg-slate-950/50">
                  <span className="text-xs text-white font-bold">Acesso ativo</span>
                  <span className={`w-10 h-5 rounded-full p-0.5 transition-colors ${active ? 'bg-emerald-500' : 'bg-slate-700'}`}>
                    <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${active ? 'translate-x-5' : ''}`} />
                  </span>
                </button>
              </div>
              <div className="modal-static-footer flex justify-end gap-2 border-t border-slate-800 bg-[#0d1729] p-4 sm:p-5">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-bold text-slate-300 hover:bg-slate-700">Cancelar</button>
                <button type="submit" disabled={saving} className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50 transition-all active:scale-95 shadow-sm">
                  <Save className="w-4 h-4" />
                  {saving ? 'Salvando...' : 'Salvar usuário'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
};
