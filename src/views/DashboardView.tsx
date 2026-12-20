import { appConfirm, appToast } from "../components/common/ConfirmDialog";
import { Modal } from "../components/common/Modal";
import { SwipeCard } from '../components/common/SwipeCard';
import { useClipboard } from '../hooks/useClipboard';
import React, { useState, useMemo } from 'react';
import { 
  ArrowRight, Plus, Scissors, CheckCircle, Clock, 
  X, Phone, Calendar, User, DollarSign, Share2, Copy, Check, MessageSquare, QrCode, CreditCard, Banknote, AlertCircle, UserRoundCheck, Play, Sparkles, TrendingUp, UserX, CheckCheck, Sunrise, Sun, Moon, Star
} from 'lucide-react';
import { Appointment, Service, Barber, Organization, ProductSale, Client, RecurringSchedule } from '../types';
import { markClientAsFixed, normalizeClientPhone } from '../utils/clients';
import { getDefaultNextSlotTime, getLocalDateKey, isBookableBusinessDateTime, timeToMinutes } from '../utils/scheduling';
import { getClientBookingUrl } from '../config/urls';
import { appointmentStatusClasses, appointmentStatusLabel, blocksAppointmentSlot, isOpenAppointmentStatus } from '../utils/appointmentStatus';
import { buildAppointmentWhatsAppUrl, WhatsAppAction } from '../utils/whatsapp';
import { WhatsAppActionsModal } from '../components/common/WhatsAppActionsModal';
import { AppTour } from '../components/common/AppTour';
import { MakeRecurringModal } from '../components/recurring/MakeRecurringModal';
import { getBusinessTerminology } from '../utils/businessType';
import { GlassButton, GlassCard } from '../components/liquid-glass';

interface DashboardViewProps {
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  services: Service[];
  barbers: Barber[];
  org: Organization;
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  recurringSchedules: RecurringSchedule[];
  setRecurringSchedules: React.Dispatch<React.SetStateAction<RecurringSchedule[]>>;
  onNavigateToFixedClients: () => void;
  productSales?: ProductSale[];
  onNavigateToAgenda: (appointmentId?: string) => void;
  onNavigateToServices: () => void;
}

const isTimeSlotOccupied = (
  slotTime: string,
  candidateDurationMinutes: number,
  barberId: string,
  dateStr: string,
  allAppointments: Appointment[],
  excludeAppointmentId?: string
): boolean => {
  const candidateStart = timeToMinutes(slotTime);
  const candidateEnd = candidateStart + (candidateDurationMinutes || 30);

  return allAppointments.some(app => {
    if (excludeAppointmentId && app.id === excludeAppointmentId) return false;
    if (!blocksAppointmentSlot(app.status)) return false;
    if (app.barber_id !== barberId) return false;

    const appDate = app.date || dateStr;
    if (appDate !== dateStr) return false;

    const appStart = timeToMinutes(app.start_time);
    const appDuration = app.duration_minutes || (app.services?.reduce((sum, s) => sum + (s.duration_minutes || 30), 0)) || 30;
    const appEnd = appStart + appDuration;

    return candidateStart < appEnd && appStart < candidateEnd;
  });
};

export const DashboardView: React.FC<DashboardViewProps> = ({ 
  appointments, 
  setAppointments,
  services,
  barbers,
  org,
  clients,
  setClients,
  recurringSchedules,
  setRecurringSchedules,
  onNavigateToFixedClients,
  productSales = [],
  onNavigateToAgenda,
  onNavigateToServices,
}) => {
  const [recurringSeedAppointment, setRecurringSeedAppointment] = useState<Appointment | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [tourCompleted, setTourCompleted] = useState(() => typeof window !== 'undefined' && localStorage.getItem('agendai_tour_completed') === '1');
  const [completingApp, setCompletingApp] = useState<Appointment | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'credit' | 'debit' | 'cash'>('pix');
  const { copied: copiedLink, error: copyError, copy } = useClipboard();
  const [modalError, setModalError] = useState('');
  const [whatsAppAppointment, setWhatsAppAppointment] = useState<Appointment | null>(null);

  const todayStr = useMemo(() => getLocalDateKey(), []);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedBarberId, setSelectedBarberId] = useState(barbers[0]?.id || '');
  const [appointmentDate, setAppointmentDate] = useState(() => getLocalDateKey());
  const [startTime, setStartTime] = useState(() => getDefaultNextSlotTime(org, todayStr));

  const isAppointmentClientFixed = (appointment: Appointment) => {
    const phone = normalizeClientPhone(appointment.client_phone);
    const name = appointment.client_name.trim().toLocaleLowerCase('pt-BR');
    return recurringSchedules.some(schedule => {
      if (schedule.status !== 'ACTIVE' && schedule.status !== 'PAUSED') return false;
      const schedulePhone = normalizeClientPhone(schedule.client_phone);
      return phone && schedulePhone
        ? phone === schedulePhone
        : schedule.client_name.trim().toLocaleLowerCase('pt-BR') === name;
    });
  };

  const markAppointmentClientFixed = (appointment: Appointment) => {
    setRecurringSeedAppointment(appointment);
  };

  const hasRecurringSchedule = (appointment: Appointment) => recurringSchedules.some(schedule => {
    if (schedule.status !== 'ACTIVE' && schedule.status !== 'PAUSED') return false;
    const phone = normalizeClientPhone(appointment.client_phone);
    return phone
      ? normalizeClientPhone(schedule.client_phone) === phone
      : schedule.client_name.trim().toLocaleLowerCase('pt-BR') === appointment.client_name.trim().toLocaleLowerCase('pt-BR');
  });

  // Saudação de acordo com o horário atual
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return { text: 'Bom dia', Icon: Sunrise };
    if (hour < 18) return { text: 'Boa tarde', Icon: Sun };
    return { text: 'Boa noite', Icon: Moon };
  }, []);

  // Data formatada em português
  const formattedDate = useMemo(() => {
    const options: Intl.DateTimeFormatOptions = { 
      weekday: 'long', 
      day: 'numeric', 
      month: 'long' 
    };
    const str = new Date().toLocaleDateString('pt-BR', options);
    return str.charAt(0).toUpperCase() + str.slice(1);
  }, []);

  // Cálculos das métricas do dia
  const todayAppointments = useMemo(() => {
    return appointments.filter(a => (a.date || todayStr) === todayStr);
  }, [appointments, todayStr]);

  const todayCompleted = todayAppointments.filter(a => a.status === 'completed');
  const todayScheduled = todayAppointments.filter(a => isOpenAppointmentStatus(a.status));
  const todayProductSales = productSales.filter((sale) => sale.status === 'completed' && sale.date === todayStr);
  const totalEmCaixaHoje = todayCompleted.reduce((acc, curr) => acc + curr.price, 0) + todayProductSales.reduce((acc, curr) => acc + Number(curr.total || 0), 0);
  const totalVendasConcluidasHoje = todayCompleted.length + todayProductSales.length;
  const ticketMedioHoje = totalVendasConcluidasHoje > 0 
    ? Math.round(totalEmCaixaHoje / totalVendasConcluidasHoje) 
    : 0;

  const now = new Date();
  const allScheduled = appointments
    .filter(a => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'arrived')
    .filter(a => {
      if (!a.date) return true;
      const value = new Date(`${a.date}T${a.start_time || '00:00'}:00`);
      return !Number.isNaN(value.getTime()) && value.getTime() >= now.getTime() - 60 * 60 * 1000;
    })
    .sort((a, b) => `${a.date || todayStr} ${a.start_time}`.localeCompare(`${b.date || todayStr} ${b.start_time}`));
  const proximoCliente = allScheduled[0];
  const proximoAtendimentoHoje = useMemo(() => todayAppointments
    .filter((appointment) => isOpenAppointmentStatus(appointment.status))
    .sort((a, b) => a.start_time.localeCompare(b.start_time))[0], [todayAppointments]);

  const publicLink = getClientBookingUrl(org.slug);

  // Totais dos serviços selecionados no modal de criação
  const modalSelectedServices = useMemo(() => {
    return services.filter(s => selectedServiceIds.includes(s.id));
  }, [services, selectedServiceIds]);

  const modalTotalPrice = useMemo(() => {
    return modalSelectedServices.reduce((sum, s) => sum + s.price, 0);
  }, [modalSelectedServices]);

  const modalTotalDuration = useMemo(() => {
    return modalSelectedServices.reduce((sum, s) => sum + (s.duration_minutes || 30), 0);
  }, [modalSelectedServices]);

  const handleCopyPublicLink = () => {
    void copy(publicLink);
  };

  const openNewAppointment = async () => {
    if (services.length === 0 || barbers.length === 0) {
      const go = await appConfirm(
        'Cadastre ao menos um serviço e um profissional antes de iniciar um atendimento. Deseja ir para Ajustes agora?',
        { title: 'Configuração inicial pendente', confirmLabel: 'Ir para Serviços' },
      );
      if (go) onNavigateToServices();
      return;
    }
    setSelectedServiceIds(services[0] ? [services[0].id] : []);
    setSelectedBarberId(barbers[0]?.id || '');
    setAppointmentDate(todayStr);
    setStartTime(getDefaultNextSlotTime(org, todayStr));
    setModalError('');
    setShowModal(true);
  };

  const advanceTodayAppointment = (appointment: Appointment) => {
    if (appointment.status === 'scheduled' || appointment.status === 'confirmed') {
      setAppointments((items) => items.map((item) => item.id === appointment.id ? { ...item, status: 'arrived' } : item));
      return;
    }
    if (appointment.status === 'arrived') {
      setAppointments((items) => items.map((item) => item.id === appointment.id ? { ...item, status: 'in_progress' } : item));
      return;
    }
    if (appointment.status === 'in_progress') setCompletingApp(appointment);
  };

  const todayAction = (appointment: Appointment) => {
    if (appointment.status === 'scheduled' || appointment.status === 'confirmed') return { label: 'Marcar chegada', icon: UserRoundCheck };
    if (appointment.status === 'arrived') return { label: 'Iniciar atendimento', icon: Play };
    return { label: 'Finalizar atendimento', icon: CheckCircle };
  };

  const toggleServiceSelection = (id: string) => {
    setSelectedServiceIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleFinishAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingApp) return;

    setAppointments(prev => prev.map(a => 
      a.id === completingApp.id ? { ...a, status: 'completed', payment_method: paymentMethod } : a
    ));
    setCompletingApp(null);
    appToast('Atendimento concluído e registrado no caixa!');
  };

  const handleCreateAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (!clientName.trim() || selectedServiceIds.length === 0) return;

    const brb = barbers.find(b => b.id === selectedBarberId) || barbers[0];
    if (!brb) {
      setModalError('Cadastre ao menos um profissional em Ajustes antes de agendar.');
      return;
    }

    const targetDate = appointmentDate || todayStr;

    if (!isBookableBusinessDateTime(startTime, modalTotalDuration, targetDate, org)) {
      const term = getBusinessTerminology(org);
      setModalError(`O horário das ${startTime} está fora do expediente, no intervalo ou em um período bloqueado ${term.prepositionPelaPelo}.`);
      return;
    }

    // VERIFICAÇÃO DE HORÁRIO OCUPADO
    const occupied = isTimeSlotOccupied(
      startTime,
      modalTotalDuration,
      brb.id,
      targetDate,
      appointments
    );

    if (occupied) {
      setModalError(`O horário das ${startTime} já está ocupado ou colide com outro agendamento para ${brb.full_name}.`);
      return;
    }

    const joinedNames = modalSelectedServices.map(s => s.name).join(' + ');

    const created: Appointment = {
      id: 'app-' + Date.now(),
      org_id: org.id,
      client_name: clientName.trim(),
      client_phone: clientPhone.trim() || 'Não informado',
      service_id: modalSelectedServices[0]?.id || '',
      service_name: joinedNames || modalSelectedServices[0]?.name || 'Atendimento',
      services: modalSelectedServices.map(s => ({
        id: s.id,
        name: s.name,
        price: s.price,
        duration_minutes: s.duration_minutes || 30,
        category: s.category,
      })),
      duration_minutes: modalTotalDuration,
      barber_id: brb.id,
      barber_name: brb.full_name,
      start_time: startTime,
      price: modalTotalPrice,
      status: 'scheduled',
      date: targetDate,
      created_at: new Date().toISOString(),
    };

    setAppointments(prev => [created, ...prev]);
    setClientName('');
    setClientPhone('');
    setSelectedServiceIds([]);
    setShowModal(false);
    appToast(`Atendimento de ${created.client_name} agendado para ${created.start_time}!`);
  };

  const getAppointmentWhatsApp = (app: Appointment, action: WhatsAppAction) =>
    buildAppointmentWhatsAppUrl(org, app, action);

  const term = getBusinessTerminology(org);

  return (
    <div className="app-view space-y-5 sm:space-y-7 xl:space-y-8 animate-fadeIn">
      {copyError && <p role="status" className="text-sm text-amber-500">{copyError}</p>}
      {/* BANNER SUPERIOR DE BOAS-VINDAS (60% superfície / 30% suporte) */}
      <div className="dashboard-welcome-panel rounded-[24px] p-4 sm:p-6 relative overflow-hidden">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-lg sm:text-2xl font-bold tracking-tight flex items-center gap-2">
              <greeting.Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--brand-accent-text)]" strokeWidth={2.5} /> {greeting.text}, {org.owner_name || org.name}!
            </h2>
            <p className="text-xs sm:text-sm font-medium leading-relaxed">{formattedDate} · Resumo {term.isSalon ? 'do seu salão' : 'da sua barbearia'} hoje.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <GlassButton
              onClick={handleCopyPublicLink}
              material="clear"
              tint={0.62}
              size="md"
              pull={false}
              icon={
                <span className="icon-swap" aria-hidden="true">
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden={!copiedLink} />
                  <Share2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden={copiedLink} />
                </span>
              }
              iconPosition="start"
              className="!h-auto !min-h-11 !gap-1.5 !px-3.5 !rounded-full !text-xs !font-semibold shrink-0"
              title="Copiar link de agendamento do cliente"
            >
              {copiedLink ? 'Link copiado!' : 'Link Cliente'}
            </GlassButton>
            <GlassButton
              onClick={() => onNavigateToAgenda()}
              material="clear"
              tint={0.62}
              size="md"
              pull={false}
              icon={<Calendar className="w-3.5 h-3.5" strokeWidth={2} />}
              iconPosition="start"
              className="!h-auto !min-h-11 !gap-1.5 !px-3.5 !rounded-full !text-xs !font-semibold shrink-0"
            >
              Ver agenda
            </GlassButton>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mt-4 sm:mt-6">
          <GlassCard material="clear" tint={0.68} blur={4} className="dashboard-welcome-stat !rounded-[12px] p-3 sm:p-4">
            <p className="text-[10px] sm:text-[11px] font-bold tracking-widest uppercase">Agendados hoje</p>
            <p className="text-2xl sm:text-3xl font-black mt-1">{todayScheduled.length}</p>
          </GlassCard>
          <GlassCard material="clear" tint={0.68} blur={4} className="dashboard-welcome-stat !rounded-[12px] p-3 sm:p-4">
            <p className="text-[10px] sm:text-[11px] font-bold tracking-widest uppercase">Próximo cliente</p>
            {proximoCliente ? <p className="text-sm sm:text-base font-bold mt-1 truncate">{proximoCliente.date && proximoCliente.date !== todayStr ? `${proximoCliente.date.split('-').reverse().slice(0, 2).join('/')} · ` : ''}{proximoCliente.start_time} · {proximoCliente.client_name}</p> : <p className="text-sm sm:text-base font-bold mt-1">Agenda livre</p>}
          </GlassCard>
        </div>
      </div>

      {!tourCompleted && <div className="agendai-feature-card border-y border-[var(--app-border-color)] py-4 sm:py-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--brand-accent-text)]"><Sparkles className="h-3.5 w-3.5" strokeWidth={2.25} /> Tour do painel</span>
            <h3 className="mt-1 text-base font-bold text-[var(--app-text-primary)] sm:text-lg">Conheça sua operação em poucos passos</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--app-text-muted)]">Agenda, equipe, serviços, atendimentos e resultados.</p>
          </div>
          <GlassButton
            type="button"
            onClick={() => setShowTour(true)}
            material="clear"
            tint={0.72}
            size="md"
            pull={false}
            icon={<ArrowRight className="h-4 w-4" strokeWidth={2.25} />}
            iconPosition="end"
            className="!h-auto !min-h-11 shrink-0 !gap-2 !rounded-full border border-[var(--app-border-color)] bg-[var(--app-surface-color)] !px-4 !text-sm !font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-support-soft)]"
          >
            Abrir tour
          </GlassButton>
        </div>
      </div>}

      {/* CARDS DE MÉTRICAS PRINCIPAIS (60% superfície calma, 30% hierarquia limpa) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 xl:gap-5">
        {/* TOTAL EM CAIXA (HOJE) */}
        <div className="dashboard-metric-card stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 xl:p-6">
          <p className="text-[10px] sm:text-xs font-medium tracking-wider uppercase text-[var(--app-text-muted)] truncate">
            FATURAMENTO HOJE
          </p>
          <p className="text-xl sm:text-3xl xl:text-4xl font-semibold text-[var(--app-text-primary)] font-mono mt-1 sm:mt-2 tracking-tight tabular-nums">
            R$ {totalEmCaixaHoje.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
          <p className="text-[9px] sm:text-[10px] text-[var(--app-text-muted)] mt-1 hidden sm:block truncate">
            {todayCompleted.length} serviços • {todayProductSales.length} produtos
          </p>
        </div>

        {/* TICKET MÉDIO HOJE */}
        <div className="dashboard-metric-card stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 xl:p-6" style={{ animationDelay: '30ms' }}>
          <p className="text-[10px] sm:text-xs font-medium tracking-wider uppercase text-[var(--app-text-muted)] truncate flex items-center justify-between">
            <span>TICKET MÉDIO</span>
            <TrendingUp className="w-3.5 h-3.5 text-[var(--app-text-muted)] shrink-0 hidden sm:inline" strokeWidth={2} />
          </p>
          <p className="text-xl sm:text-3xl xl:text-4xl font-semibold text-[var(--app-text-primary)] font-mono mt-1 sm:mt-2 tracking-tight tabular-nums">
            R$ {ticketMedioHoje.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
          <p className="text-[9px] sm:text-[10px] text-[var(--app-text-muted)] mt-1 hidden sm:block truncate">
            {totalVendasConcluidasHoje > 0 ? `Média por atendimento` : 'Sem vendas hoje'}
          </p>
        </div>

        {/* ATENDIMENTOS DO DIA */}
        <div className="dashboard-metric-card stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 xl:p-6" style={{ animationDelay: '60ms' }}>
          <p className="text-[10px] sm:text-xs font-medium tracking-wider uppercase text-[var(--app-text-muted)] truncate">
            <span className="sm:hidden">ATENDIMENTOS</span>
            <span className="hidden sm:inline">ATENDIMENTOS DO DIA</span>
          </p>
          <p className="text-xl sm:text-3xl xl:text-4xl font-semibold text-[var(--app-text-primary)] font-mono mt-1 sm:mt-2 tracking-tight">
            {todayAppointments.length}
          </p>
          <p className="text-[9px] sm:text-[10px] text-[var(--app-text-muted)] mt-1 hidden sm:block truncate">
            {todayScheduled.length} agendados • {todayCompleted.length} concl.
          </p>
        </div>

        {/* TOTAL AGENDAMENTOS PENDENTES */}
        <div className="dashboard-metric-card stagger-item min-w-0 rounded-[18px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 xl:p-6" style={{ animationDelay: '90ms' }}>
          <p className="text-[10px] sm:text-xs font-medium tracking-wider uppercase text-[var(--app-text-muted)] truncate">
            EM ABERTO
          </p>
          <p className="text-xl sm:text-3xl xl:text-4xl font-semibold text-[var(--brand-accent-text)] font-mono mt-1 sm:mt-2 tracking-tight">
            {allScheduled.length}
          </p>
          <p className="text-[9px] sm:text-[10px] text-[var(--app-text-muted)] mt-1 hidden sm:block truncate">agendamentos futuros</p>
        </div>
      </div>

      {/* SEÇÃO: ATENDIMENTOS DA BARBEARIA */}
      <div className="space-y-3.5 pt-1">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--app-border-color)] pb-3">
          <div>
            <h3 className="text-base sm:text-xl font-bold text-[var(--app-text-primary)] tracking-tight">
              Atendimentos Recentes
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <GlassButton
              onClick={openNewAppointment}
              material="tinted"
              size="md"
              icon={<Plus className="w-4 h-4" strokeWidth={2.5} />}
              iconPosition="start"
              className="!h-auto !min-h-11 !px-4 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] !font-bold !rounded-full !text-xs sm:!text-sm !gap-2 whitespace-nowrap"
            >
              Novo atendimento
            </GlassButton>
          </div>
        </div>

        {/* LISTA DE ATENDIMENTOS */}
        <div className="rounded-[24px]">
          {appointments.length === 0 ? (
            <div className="bg-[var(--app-surface-color)] border border-[var(--app-border-color)] rounded-[24px] p-8 sm:p-12 text-center max-w-md mx-auto space-y-3">
              <div className="w-12 h-12 rounded-[14px] bg-[var(--app-support-soft)] text-[var(--app-text-primary)] flex items-center justify-center mx-auto">
                <Calendar className="w-6 h-6" strokeWidth={2} />
              </div>
              <h4 className="font-bold text-[var(--app-text-primary)] text-base">Nenhum atendimento registrado</h4>
              <p className="text-xs text-[var(--app-text-muted)]">
                Compartilhe o seu link público com os clientes ou lance um novo atendimento.
              </p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-3.5">
              {appointments.slice(0, 15).map((app, index) => {
                const isToday = (app.date || todayStr) === todayStr;
                const formattedDateBadge = isToday ? 'HOJE' : new Date(app.date + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

                return (
                  <SwipeCard
                    key={app.id}
                    swipeRight={{ label: 'Ver na agenda', tone: 'success', onAction: () => onNavigateToAgenda(app.id) }}
                  >
                  <div 
                    key={app.id}
                    style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                    className="stagger-item appointment-person-card bg-[var(--app-surface-color)] border border-[var(--app-border-color)] rounded-[20px] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 transition-all space-y-2 sm:space-y-0"
                  >
                    <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
                      <div className="w-14 sm:w-16 text-center shrink-0 space-y-1">
                        <span className="text-base sm:text-xl font-bold text-[var(--app-text-primary)] font-mono block leading-tight">{app.start_time}</span>
                        <span className={`block w-full text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-[8px] leading-tight ${
                          isToday ? 'bg-[var(--app-support-surface)] text-[var(--app-support-ink)]' : 'bg-[var(--app-support-soft)] text-[var(--app-text-muted)]'
                        }`}>
                          {formattedDateBadge}
                        </span>
                      </div>
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <h4 className="font-bold text-[var(--app-text-primary)] text-sm sm:text-base leading-snug truncate">{app.client_name}</h4>

                        {/* LISTA DE SERVIÇOS DO ATENDIMENTO */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {app.services && app.services.length > 0 ? (
                            app.services.map((srv, idx) => (
                              <span key={idx} className="text-[11px] bg-[var(--app-support-soft)] border border-[var(--app-border-color)] text-[var(--app-text-primary)] px-2.5 py-0.5 rounded-[8px] font-medium">
                                {srv.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] bg-[var(--app-support-soft)] border border-[var(--app-border-color)] text-[var(--app-text-primary)] px-2.5 py-0.5 rounded-[8px] font-medium">
                              {app.service_name}
                            </span>
                          )}
                          <span className="text-xs text-[var(--app-text-primary)] font-bold font-mono ml-1">
                            R$ {app.price.toFixed(2)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] sm:text-[11px] text-[var(--app-text-muted)] pt-0.5">
                          <span>{term.professionalSingular}: <strong className="text-[var(--app-text-primary)]">{app.barber_name}</strong></span>
                          {app.client_phone && app.client_phone !== 'Não informado' && (
                            <button
                              type="button"
                              onClick={() => setWhatsAppAppointment(app)}
                              className="text-[var(--app-text-primary)] hover:opacity-80 flex items-center gap-1 bg-[var(--app-support-soft)] border border-[var(--app-border-color)] px-2.5 py-0.5 rounded-[8px] text-[10px] font-medium transition-colors"
                              title="Ações pelo WhatsApp"
                            >
                              <MessageSquare className="w-2.5 h-2.5 sm:w-3 sm:h-3" strokeWidth={2} />
                              WhatsApp
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--app-border-color)] w-full md:w-auto">
                      {!hasRecurringSchedule(app) && (
                        <button
                          type="button"
                          onClick={() => markAppointmentClientFixed(app)}
                          className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] px-3 text-[11px] font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-support-soft)] transition-colors active:scale-95"
                          title="Configurar dia, horário e frequência fixos"
                        ><Star className="h-3.5 w-3.5 text-[var(--brand-accent-text)]" strokeWidth={2.25} />{isAppointmentClientFixed(app) ? 'Configurar horários' : 'Tornar fixo'}</button>
                      )}
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold shrink-0 ${appointmentStatusClasses(app.status)}`}>
                        {appointmentStatusLabel(app.status)}
                      </span>

                      {isOpenAppointmentStatus(app.status) && (
                        <div className="flex flex-wrap items-center gap-1.5 justify-end">
                          {(app.status === 'scheduled' || app.status === 'confirmed') && (
                            <button
                              onClick={() => setAppointments(prev => prev.map(a => a.id === app.id ? { ...a, status: 'arrived' } : a))}
                              className="min-h-11 px-3 bg-[var(--app-support-soft)] hover:brightness-95 border border-[var(--app-border-color)] text-[var(--app-text-primary)] rounded-[10px] text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95"
                            ><UserRoundCheck className="w-3.5 h-3.5" strokeWidth={2.25} /> Chegou</button>
                          )}
                          {app.status === 'arrived' && (
                            <button
                              onClick={() => setAppointments(prev => prev.map(a => a.id === app.id ? { ...a, status: 'in_progress' } : a))}
                              className="min-h-11 px-3 bg-[var(--app-support-soft)] hover:brightness-95 border border-[var(--app-border-color)] text-[var(--app-text-primary)] rounded-[10px] text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95"
                            ><Play className="w-3.5 h-3.5" strokeWidth={2.25} /> Iniciar</button>
                          )}
                          {app.status === 'in_progress' && (
                            <button
                              onClick={() => setCompletingApp(app)}
                              className="min-h-11 px-3.5 py-1.5 bg-[var(--brand-color)] hover:brightness-105 text-[var(--brand-contrast-color)] font-bold rounded-[10px] text-[11px] transition-all flex items-center gap-1.5 active:scale-95"
                            ><CheckCircle className="w-3.5 h-3.5" strokeWidth={2.5} /> Finalizar</button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  </SwipeCard>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODAL CONCLUIR ATENDIMENTO (BOTTOM SHEET NO CELULAR) */}
      {showTour && <AppTour appointments={appointments} barbers={barbers} services={services} productSales={productSales} onClose={() => setShowTour(false)} onComplete={() => { localStorage.setItem('agendai_tour_completed', '1'); setTourCompleted(true); }} />}
      <WhatsAppActionsModal
        open={Boolean(whatsAppAppointment)}
        recipientName={whatsAppAppointment?.client_name || 'cliente'}
        onClose={() => setWhatsAppAppointment(null)}
        actions={whatsAppAppointment ? [
          { action: 'confirm', label: 'Confirmar horário', href: getAppointmentWhatsApp(whatsAppAppointment, 'confirm') },
          { action: 'reminder', label: 'Lembrar atendimento', href: getAppointmentWhatsApp(whatsAppAppointment, 'reminder') },
          { action: 'thanks', label: 'Agradecer atendimento', href: getAppointmentWhatsApp(whatsAppAppointment, 'thanks') },
          { action: 'inactive', label: 'Chamar cliente inativo', href: getAppointmentWhatsApp(whatsAppAppointment, 'inactive') },
        ] : []}
      />

      {completingApp && (
        <Modal label="Finalizar atendimento" onClose={() => setCompletingApp(null)} className="fixed inset-0 z-[220] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="modal-shell-fixed bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full shadow-2xl animate-fadeIn max-h-[90dvh]">
            <div className="modal-static-header flex justify-between items-center border-b border-slate-800 p-4 sm:p-5 bg-slate-900">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-400" />
                Concluir Atendimento
              </h3>
              <button aria-label="Fechar janela" onClick={() => setCompletingApp(null)} className="text-slate-400 hover:text-white p-1 rounded-lg min-w-[44px] min-h-[44px] inline-flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="modal-scroll-body p-4 sm:p-5 space-y-4">
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-xs space-y-2">
                <p><span className="text-slate-400">Cliente:</span> <strong className="text-white">{completingApp.client_name}</strong></p>
                <p><span className="text-slate-400">Profissional:</span> <strong className="text-white">{completingApp.barber_name}</strong></p>
                
                <div className="border-t border-slate-800/80 pt-1.5">
                  <span className="text-slate-400 block mb-1">Serviços:</span>
                  {completingApp.services && completingApp.services.length > 0 ? (
                    completingApp.services.map((s, idx) => (
                      <div key={idx} className="flex justify-between text-slate-300 py-0.5">
                        <span>• {s.name}</span>
                        <span className="font-mono">R$ {s.price.toFixed(2)}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex justify-between text-slate-300">
                      <span>• {completingApp.service_name}</span>
                      <span className="font-mono">R$ {completingApp.price.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="flex justify-between border-t border-slate-800/80 pt-2 font-bold">
                  <span className="text-slate-300">Total a Receber:</span>
                  <span className="text-base font-bold text-emerald-400 font-mono">R$ {completingApp.price.toFixed(2)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Forma de Pagamento
                </label>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de Pagamento">
                  {[
                    { id: 'pix', label: 'Pix', icon: QrCode },
                    { id: 'credit', label: 'Cartão Crédito', icon: CreditCard },
                    { id: 'debit', label: 'Cartão Débito', icon: CreditCard },
                    { id: 'cash', label: 'Dinheiro', icon: Banknote },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPaymentMethod(m.id as any)}
                        className={`p-2.5 rounded-[12px] text-xs font-semibold border flex items-center gap-2 transition-all ${
                          active
                            ? 'bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)] border-[var(--brand-color)]'
                            : 'bg-[var(--app-surface-dark)] text-[var(--app-text-muted)] border-[var(--app-border-color)] hover:text-[var(--app-text-primary)]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                            active
                              ? 'border-[var(--brand-color)] bg-[var(--brand-color)]'
                              : 'border-[var(--app-border-strong)] bg-transparent'
                          }`}
                        >
                          {active && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-contrast-color)]" />}
                        </span>
                        <Icon className="w-4 h-4 shrink-0" strokeWidth={2} />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="modal-static-footer flex justify-end gap-2 p-4 sm:p-5 border-t border-slate-800 bg-slate-900">
              <button
                type="button"
                onClick={() => setCompletingApp(null)}
                className="min-h-11 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleFinishAppointment}
                className="min-h-11 flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/10 active:scale-98"
              >
                Confirmar e Concluir
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL NOVO ATENDIMENTO (BOTTOM SHEET NO CELULAR) */}
      {showModal && (
        <Modal label="Novo agendamento" onClose={() => setShowModal(false)} className="fixed inset-0 z-[220] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="modal-shell-fixed bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full shadow-2xl animate-fadeIn max-h-[90dvh]">
            <div className="modal-static-header flex justify-between items-center border-b border-slate-800 p-4 sm:p-5 bg-slate-900">
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-400" />
                Novo Atendimento
              </h3>
              <button aria-label="Fechar janela" 
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mx-4 sm:mx-5 mt-4 p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateAppointment} className="flex min-h-0 flex-1 flex-col">
              <div className="modal-scroll-body p-4 sm:p-5 space-y-3.5">
                <div>
                  <label htmlFor="dashboard-field-1" className="block text-xs font-semibold text-slate-300 mb-1">
                    Nome do Cliente *
                  </label>
                  <input id="dashboard-field-1"
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ex: Carlos Eduardo"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dashboard-field-2" className="block text-xs font-semibold text-slate-300 mb-1">
                    WhatsApp do Cliente
                  </label>
                  <input id="dashboard-field-2"
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="(84) 99999-0000"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="dashboard-field-date" className="block text-xs font-semibold text-slate-300 mb-1">
                    Data *
                  </label>
                  <input id="dashboard-field-date"
                    type="date"
                    required
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none font-mono"
                  />
                </div>

                {/* SELEÇÃO DE MÚLTIPLOS SERVIÇOS */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      Serviços * ({selectedServiceIds.length} selecionado(s))
                    </label>
                    {modalTotalPrice > 0 && (
                      <span className="text-xs text-emerald-400 font-bold font-mono">
                        R$ {modalTotalPrice.toFixed(2)} ({modalTotalDuration} min)
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1" role="group" aria-label="Selecionar serviços">
                    {services.map((s) => {
                      const isChecked = selectedServiceIds.includes(s.id);
                      return (
                        <button type="button" role="checkbox" aria-checked={isChecked}
                          key={s.id}
                          onClick={() => toggleServiceSelection(s.id)}
                          className={`w-full text-left gap-2 p-2.5 rounded-[12px] border text-xs cursor-pointer flex items-center justify-between transition-all ${
                            isChecked
                              ? 'bg-[var(--brand-accent-soft)] border-[var(--brand-color)] text-[var(--app-text-primary)]'
                              : 'bg-[var(--app-surface-dark)] border-[var(--app-border-color)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span aria-hidden="true" className={`shrink-0 w-4 h-4 rounded-[4px] flex items-center justify-center border transition-colors ${
                              isChecked ? 'bg-[var(--brand-color)] border-[var(--brand-color)] text-[var(--brand-contrast-color)]' : 'border-[var(--app-border-strong)] bg-transparent text-transparent'
                            }`}>
                              <Check className="w-3 h-3" strokeWidth={3} />
                            </span>
                            <span className="font-semibold">{s.name}</span>
                            <span className="shrink-0 text-[10px] opacity-70">({s.duration_minutes}m)</span>
                          </span>
                          <span className="shrink-0 whitespace-nowrap font-mono font-bold text-[var(--app-text-primary)]">R$ {s.price.toFixed(2)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="dashboard-field-3" className="block text-xs font-semibold text-slate-300 mb-1">
                      {term.professionalSingular} *
                    </label>
                    <select id="dashboard-field-3"
                      value={selectedBarberId}
                      onChange={(e) => setSelectedBarberId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    >
                      {barbers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.full_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="dashboard-field-4" className="block text-xs font-semibold text-slate-300 mb-1">
                      Horário *
                    </label>
                    <input id="dashboard-field-4"
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="modal-static-footer flex justify-end gap-2 p-4 sm:p-5 border-t border-slate-800 bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-medium hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={selectedServiceIds.length === 0}
                  className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition-colors disabled:opacity-50 active:scale-95"
                >
                  Confirmar (R$ {modalTotalPrice.toFixed(2)})
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {recurringSeedAppointment && (
        <MakeRecurringModal
          appointment={recurringSeedAppointment}
          org={org}
          barbers={barbers}
          services={services}
          recurringSchedules={recurringSchedules}
          setRecurringSchedules={setRecurringSchedules}
          appointments={appointments}
          onClose={() => setRecurringSeedAppointment(null)}
          onSuccess={(schedule) => {
            setClients(current => markClientAsFixed(current, { name: schedule.client_name, phone: schedule.client_phone, org_id: org.id }));
            onNavigateToFixedClients();
          }}
        />
      )}
    </div>
  );
};
