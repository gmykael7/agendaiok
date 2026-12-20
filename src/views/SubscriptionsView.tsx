import { appConfirm, appToast } from '../components/common/ConfirmDialog';
import React, { useState } from 'react';
import { BadgeCheck, Check, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import type { Client, Organization, SubscriptionPlan } from '../types';
import { GlassCard } from '../components/liquid-glass';

export function SubscriptionsView({
  org,
  setOrg,
  clients,
}: {
  org: Organization;
  setOrg: React.Dispatch<React.SetStateAction<Organization>>;
  clients: Client[];
}) {
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [services, setServices] = useState('1');
  const [benefits, setBenefits] = useState('');
  const [formError, setFormError] = useState('');

  const plans = org.subscription_plans || [];

  const resetForm = () => {
    setEditingPlanId(null);
    setName('');
    setPrice('');
    setServices('1');
    setBenefits('');
    setFormError('');
  };

  const startEdit = (plan: SubscriptionPlan) => {
    setEditingPlanId(plan.id);
    setName(plan.name);
    setPrice(String(plan.monthly_price));
    setServices(String(plan.included_services));
    setBenefits(plan.benefits || '');
    setFormError('');
  };

  const submitPlan = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    const monthly_price = Number(price.replace(',', '.'));
    const included_services = Math.max(0, Math.floor(Number(services)));
    if (!name.trim()) {
      setFormError('Informe o nome do plano.');
      return;
    }
    if (!Number.isFinite(monthly_price) || monthly_price < 0) {
      setFormError('Informe um valor mensal válido (maior ou igual a R$ 0,00).');
      return;
    }

    if (editingPlanId) {
      setOrg((current) => ({
        ...current,
        subscription_plans: (current.subscription_plans || []).map((plan) =>
          plan.id === editingPlanId
            ? {
                ...plan,
                name: name.trim(),
                monthly_price,
                included_services,
                benefits: benefits.trim() || undefined,
              }
            : plan,
        ),
      }));
      appToast(`Plano "${name.trim()}" atualizado!`);
      resetForm();
      return;
    }

    const plan: SubscriptionPlan = {
      id: `plan-${Date.now()}`,
      name: name.trim(),
      monthly_price,
      included_services,
      benefits: benefits.trim() || undefined,
      active: true,
    };
    setOrg((current) => ({ ...current, subscription_plans: [...(current.subscription_plans || []), plan] }));
    appToast(`Plano "${plan.name}" criado!`);
    resetForm();
  };

  const remove = async (id: string) => {
    if (await appConfirm('Excluir este plano? Assinantes existentes não serão apagados.', { danger: true })) {
      setOrg((current) => ({ ...current, subscription_plans: (current.subscription_plans || []).filter((plan) => plan.id !== id) }));
      if (editingPlanId === id) resetForm();
      appToast('Plano excluído.');
    }
  };

  const alerts = clients
    .filter((client) => client.subscription_plan_id)
    .map((client) => {
      const plan = plans.find((item) => item.id === client.subscription_plan_id);
      const used = String(client.subscription_cycle_start || '').slice(0, 7) === new Date().toISOString().slice(0, 7)
        ? Number(client.subscription_services_used || 0)
        : 0;
      return { client, plan, used };
    });

  return (
    <div className="app-view space-y-6 animate-fadeIn">
      <GlassCard
        material="clear"
        tint={0.84}
        blur={4}
        className="!rounded-[24px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] bg-[#121B2E] p-5 sm:p-6"
      >
        <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <BadgeCheck className="w-6 h-6 text-violet-700 dark:text-violet-300" strokeWidth={2.5} />
          Clube de Assinaturas
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">Monte planos que fazem sentido para {org.business_type === 'salon' ? 'este salão' : 'esta barbearia'}. Nada vem pré-definido.</p>
      </GlassCard>

      {alerts.length > 0 && (
        <section className="rounded-3xl border border-amber-600/25 bg-amber-500/10 dark:border-amber-400/20 dark:bg-amber-400/[0.05] p-5">
          <h3 className="font-black text-amber-900 dark:text-amber-100 text-sm">Alertas de renovação e limite</h3>
          <div className="mt-3 grid md:grid-cols-2 gap-2">
            {alerts.map(({ client, plan, used }) => (
              <div key={client.id} className="rounded-xl bg-slate-950/60 border border-slate-800 p-3 text-xs text-slate-300">
                <strong className="text-white">{client.name}</strong> · {plan?.name || 'Plano removido'}
                <br />
                <span className="text-amber-800 dark:text-amber-200">
                  {plan && used >= plan.included_services
                    ? 'Limite do ciclo utilizado — preparar renovação.'
                    : `Ciclo em andamento: ${used}/${plan?.included_services || 0} usos.`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <form onSubmit={submitPlan} className="rounded-3xl border border-slate-800 bg-[#121B2E] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white">
            {editingPlanId ? 'Editar plano selecionado' : 'Novo plano mensal'}
          </h3>
          {editingPlanId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" /> Cancelar edição
            </button>
          )}
        </div>

        {formError && (
          <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
            {formError}
          </p>
        )}

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Nome do plano *</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Clube Corte Ilimitado"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Valor mensal (R$) *</span>
            <input
              required
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Ex: 89,90"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white font-mono focus:border-violet-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Serviços incluídos no ciclo *</span>
            <input
              required
              type="number"
              min="0"
              value={services}
              onChange={(e) => setServices(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white font-mono focus:border-violet-400 focus:outline-none"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-300">Benefícios extras (opcional)</span>
            <input
              value={benefits}
              onChange={(e) => setBenefits(e.target.value)}
              placeholder="Ex: 10% em produtos"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </label>
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-violet-400 hover:bg-violet-300 px-4 py-3 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
        >
          {editingPlanId ? <Save className="w-4 h-4" strokeWidth={2.5} /> : <Plus className="w-4 h-4" strokeWidth={2.5} />}
          {editingPlanId ? 'Salvar alterações do plano' : 'Criar plano'}
        </button>
      </form>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {plans.map((plan) => (
          <article key={plan.id} className="rounded-3xl border border-violet-600/25 bg-violet-500/10 dark:border-violet-400/20 dark:bg-violet-400/[0.05] p-5">
            <div className="flex justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-black text-white truncate">{plan.name}</h3>
                <p className="text-2xl text-violet-700 dark:text-violet-200 font-mono font-black mt-2">
                  R$ {plan.monthly_price.toFixed(2).replace('.', ',')}
                  <small className="text-xs text-slate-400">/mês</small>
                </p>
              </div>
              <div className="flex items-start gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(plan)}
                  className="p-2 text-slate-300 hover:text-white hover:bg-slate-800/70 rounded-xl min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                  aria-label={`Editar plano ${plan.name}`}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(plan.id)}
                  className="p-2 text-rose-300 hover:bg-rose-500/10 rounded-xl min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                  aria-label={`Excluir plano ${plan.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-300 flex gap-2">
              <Check className="w-4 h-4 text-emerald-300 shrink-0" />
              {plan.included_services} serviço(s) por ciclo
            </p>
            {plan.benefits && <p className="mt-2 text-xs text-slate-400">{plan.benefits}</p>}
          </article>
        ))}
      </div>

      {!plans.length && (
        <div className="rounded-3xl border border-dashed border-slate-700 p-10 text-center text-slate-500 text-sm">
          Crie o primeiro plano {org.business_type === 'salon' ? 'deste salão' : 'desta barbearia'} quando a estratégia comercial estiver definida.
        </div>
      )}
    </div>
  );
}
