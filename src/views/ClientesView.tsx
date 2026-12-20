import { Modal } from "../components/common/Modal";
import { GlassButton, GlassCard } from '../components/liquid-glass';
import { localDateKey } from '../utils/localDate';
import { consumeClientSearchFocus } from '../utils/searchFocus';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Phone,
  MessageSquare,
  X,
  CalendarDays,
  WalletCards,
  TrendingUp,
  History,
  Clock3,
  Scissors,
  UserRound,
  Save,
  UserCheck,
  UserMinus,
  Star,
  Pencil,
  Trash2,
  AlertTriangle,
  UserX,
  Sparkles,
  Award,
  Gift,
  FileSpreadsheet,
  ShieldCheck,
  CheckCircle2,
  Download,
  Cake,
} from 'lucide-react';
import { ActionButton } from '../components/common/ActionButton';
import { Client, Appointment, Organization, Barber, Service, RecurringSchedule } from '../types';
import { clientIdentityKey, dedupeClients, markClientAsFixed, normalizeClientPhone, upsertClient } from '../utils/clients';
import { buildClientWhatsAppUrl, WhatsAppAction } from '../utils/whatsapp';
import {
  getClientCrmStats,
  createClientAppointmentsIndex,
  getClientAppointmentsFromIndex,
  getBirthdayStatus,
} from '../utils/clientCrm';
import { WhatsAppActionsModal } from '../components/common/WhatsAppActionsModal';
import { LoyaltyCardWidget } from '../components/loyalty/LoyaltyCardWidget';
import { addLoyaltyStampToClient, redeemLoyaltyRewardFromClient } from '../utils/loyalty';
import type { SpreadsheetValidationResult } from '../utils/clientImport';
import { AdminRecurringSchedulesManager } from '../components/recurring/AdminRecurringSchedulesManager';
import { MakeRecurringModal } from '../components/recurring/MakeRecurringModal';
import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';

interface ClientesViewProps {
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  org: Organization;
  setOrg: React.Dispatch<React.SetStateAction<Organization>>;
  barbers?: Barber[];
  services?: Service[];
  recurringSchedules?: RecurringSchedule[];
  setRecurringSchedules?: React.Dispatch<React.SetStateAction<RecurringSchedule[]>>;
  openRecurringOnMount?: boolean;
  onRecurringOpened?: () => void;
  onCloudSnapshotCommitted?: (updatedAt: string) => void;
}

type ClientFilter = 'all' | 'active' | 'inactive';

const formatMoney = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const statusMeta = (status: Appointment['status']) => {
  if (status === 'completed') return { label: 'Concluído', className: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/25' };
  if (status === 'canceled') return { label: 'Cancelado', className: 'text-rose-300 bg-rose-400/10 border-rose-400/25' };
  if (status === 'no_show') return { label: 'Não compareceu', className: 'text-orange-300 bg-orange-400/10 border-orange-400/25' };
  if (status === 'in_progress') return { label: 'Em atendimento', className: 'text-blue-200 bg-blue-400/10 border-blue-400/25' };
  if (status === 'arrived') return { label: 'Chegou', className: 'text-cyan-200 bg-cyan-400/10 border-cyan-400/25' };
  if (status === 'confirmed') return { label: 'Confirmado', className: 'text-sky-200 bg-sky-400/10 border-sky-400/25' };
  return { label: 'Agendado', className: 'text-amber-200 bg-amber-300/10 border-amber-300/25' };
};

export const ClientesView: React.FC<ClientesViewProps> = ({
  clients,
  setClients,
  appointments,
  setAppointments,
  org,
  setOrg,
  barbers = [],
  services = [],
  recurringSchedules = [],
  setRecurringSchedules,
  openRecurringOnMount = false,
  onRecurringOpened,
  onCloudSnapshotCommitted,
}) => {
  const [activeMainTab, setActiveMainTab] = useState<'crm' | 'recurring'>(openRecurringOnMount ? 'recurring' : 'crm');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [whatsAppClient, setWhatsAppClient] = useState<Client | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [recurringSeedAppointment, setRecurringSeedAppointment] = useState<Appointment | null>(null);
  const [profileNotes, setProfileNotes] = useState('');
  const [profileHaircutNotes, setProfileHaircutNotes] = useState('');
  const [profileBirthDate, setProfileBirthDate] = useState('');
  const [profilePreferences, setProfilePreferences] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState(false);
  const [editingName, setEditingName] = useState('');
  const [editingPhone, setEditingPhone] = useState('');
  const [showNameEditor, setShowNameEditor] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [filter, setFilter] = useState<ClientFilter>('all');
  const [pendingSearchFocusId, setPendingSearchFocusId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [importResult, setImportResult] = useState<(SpreadsheetValidationResult & { added: number; updated: number }) | null>(null);
  const [importError, setImportError] = useState<string>('');
  const importInputRef = useRef<HTMLInputElement>(null);
  const inactiveDays: 30 | 45 | 60 = [30, 45, 60].includes(Number(org.crm_inactive_days))
    ? (Number(org.crm_inactive_days) as 30 | 45 | 60)
    : 45;

  const allClients = useMemo(() => {
    const map = new Map<string, Client>();
    const archivedKeys = new Set(
      (clients || [])
        .filter((client) => client?.archived === true)
        .map((client) => clientIdentityKey(client))
        .filter(Boolean),
    );

    dedupeClients(clients)
      .filter((client) => client.archived !== true)
      .forEach((client) => {
        const key = clientIdentityKey(client);
        if (key) map.set(key, { ...client });
      });

    appointments.forEach((appointment) => {
      const phoneKey = normalizeClientPhone(appointment.client_phone);
      const key = clientIdentityKey({
        name: appointment.client_name,
        phone: appointment.client_phone,
        org_id: appointment.org_id || org.id,
      });
      if (archivedKeys.has(key)) return;
      if (!map.has(key)) {
        map.set(key, {
          id: `cli-${phoneKey || appointment.id}`,
          org_id: appointment.org_id,
          name: appointment.client_name,
          phone: appointment.client_phone || 'Não informado',
          total_visits: 0,
          total_spent: 0,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [clients, appointments, org.id]);

  const appointmentsIndex = useMemo(() => createClientAppointmentsIndex(appointments), [appointments]);

  const clientsWithStats = useMemo(() => {
    const now = new Date();
    return allClients.map((client) => {
      const clientApps = getClientAppointmentsFromIndex(client, appointmentsIndex);
      return {
        client,
        stats: getClientCrmStats(client, clientApps, now, true),
      };
    });
  }, [allClients, appointmentsIndex]);

  const inactiveClients = useMemo(() => clientsWithStats.filter(({ stats }) =>
    !stats.upcomingAppointment && stats.daysSinceLastVisit !== null && stats.daysSinceLastVisit >= inactiveDays,
  ), [clientsWithStats, inactiveDays]);

  const activeClients = useMemo(() => clientsWithStats.filter(({ stats }) =>
    Boolean(stats.upcomingAppointment) || (stats.daysSinceLastVisit !== null && stats.daysSinceLastVisit < inactiveDays),
  ), [clientsWithStats, inactiveDays]);

  const filtered = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return clientsWithStats.filter(({ client, stats }) => {
      const matchesSearch = !normalizedSearch ||
        client.name.toLowerCase().includes(normalizedSearch) ||
        client.phone.toLowerCase().includes(normalizedSearch) ||
        stats.favoriteService.toLowerCase().includes(normalizedSearch) ||
        stats.favoriteBarber.toLowerCase().includes(normalizedSearch);

      const isInactive = !stats.upcomingAppointment && stats.daysSinceLastVisit !== null && stats.daysSinceLastVisit >= inactiveDays;
      const isActive = Boolean(stats.upcomingAppointment) || (stats.daysSinceLastVisit !== null && stats.daysSinceLastVisit < inactiveDays);
      if (filter === 'inactive' && !isInactive) return false;
      if (filter === 'active' && !isActive) return false;
      return matchesSearch;
    });
  }, [clientsWithStats, search, filter, inactiveDays]);

  const [visibleCount, setVisibleCount] = useState(36);

  useEffect(() => {
    setVisibleCount(36);
  }, [search, filter]);

  const paginatedClients = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  useEffect(() => {
    if (openRecurringOnMount) onRecurringOpened?.();
  }, [openRecurringOnMount, onRecurringOpened]);

  useEffect(() => {
    const id = consumeClientSearchFocus();
    if (!id) return;
    const target = allClients.find((client) => client.id === id);
    if (!target) return;
    setFilter('all');
    setSearch(target.name);
    setVisibleCount(Math.max(36, allClients.length));
    setPendingSearchFocusId(id);
  }, [allClients]);

  useEffect(() => {
    if (!pendingSearchFocusId) return;
    const frame = requestAnimationFrame(() => {
      const element = document.querySelector<HTMLElement>(`[data-client-id="${pendingSearchFocusId}"]`);
      if (!element) return;
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.classList.add('agenda-focus-flash');
      setPendingSearchFocusId(null);
      window.setTimeout(() => element.classList.remove('agenda-focus-flash'), 1800);
    });
    return () => cancelAnimationFrame(frame);
  }, [paginatedClients, pendingSearchFocusId]);

  const handleAddClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setClients((prev) => upsertClient(prev, {
      name: name.trim(),
      phone: phone.trim() || 'Não informado',
      visitDelta: 0,
      spentDelta: 0,
      lastVisit: 'Novo cliente',
    }));
    setName('');
    setPhone('');
    setShowModal(false);
  };

  // Exporta a base consolidada (clientes + clientes vindos só de atendimentos) em .xlsx.
  // Os cabeçalhos são os que a própria importação reconhece, então a planilha volta sem ajustes.
  const handleExportClients = async () => {
    try {
      const rows = allClients.map((client) => ({
        Nome: client.name,
        Celular: client.phone && client.phone !== 'Não informado' ? client.phone : '',
        Email: client.email || '',
        Visitas: client.total_visits || 0,
        'Total gasto': Number(client.total_spent || 0),
        'Última visita': client.last_visit || '',
        Pontos: Number(client.loyalty_points || 0),
        Observações: client.notes || '',
      }));
      const headers = Object.keys(rows[0] || {});
      const data = [headers, ...rows.map((row) => headers.map((header) => row[header as keyof typeof row]))];
      const date = localDateKey();
      const workbook = writeXlsxFile(data as any, { sheet: 'Clientes' });
      await workbook.toFile(`clientes-agendai-${date}.xlsx`);
    } catch (error) {
      console.error('Falha ao exportar clientes:', error);
      setImportError('Não foi possível exportar a planilha agora. Tente novamente.');
    }
  };

  const handleImportClients = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImportError('');
    try {
      const extension = file.name.toLowerCase().split('.').pop() || '';
      if (!['xlsx', 'xls', 'csv'].includes(extension)) {
        throw new Error('Selecione um arquivo .xlsx, .xls ou .csv.');
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('A planilha excede o limite de 5 MB.');
      }
      const [{ parseAndValidateClientWorkbook, applyClientsToCrm }, rows] = await Promise.all([
        import('../utils/clientImport'),
        readSheet(file, 1),
      ]);
      const validation = parseAndValidateClientWorkbook(rows);

      const applied = applyClientsToCrm(clients, validation.importedClients, org.id);
      setClients(applied.nextClients);

      setImportResult({
        ...validation,
        added: applied.added,
        updated: applied.updated,
      });
    } catch (error) {
      setImportResult(null);
      setImportError(error instanceof Error ? error.message : 'Não foi possível ler este arquivo.');
    }
  };

  const latestAppointmentForClient = (client: Client) => {
    const clientApps = getClientAppointmentsFromIndex(client, appointmentsIndex);
    return getClientCrmStats(client, clientApps, undefined, true).appointments[0];
  };

  const getClientWhatsApp = (client: Client, action: WhatsAppAction) =>
    buildClientWhatsAppUrl(org, client, action, latestAppointmentForClient(client));

  const openProfile = (client: Client) => {
    setSelectedClient(client);
    setProfileNotes(client.notes || '');
    setProfileHaircutNotes(client.haircut_notes || '');
    const rawBirth = client.birth_date || '';
    const ddmmyyyyMatch = rawBirth.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const normalizedBirth = ddmmyyyyMatch ? `${ddmmyyyyMatch[3]}-${ddmmyyyyMatch[2]}-${ddmmyyyyMatch[1]}` : rawBirth;
    setProfileBirthDate(normalizedBirth);
    setProfilePreferences(client.preferences || '');
    setEditingName(client.name);
    setEditingPhone(client.phone || '');
    setShowNameEditor(false);
    setShowDeleteConfirm(false);
    setProfileSaveSuccess(false);
  };

  const saveNotes = () => {
    if (!selectedClient) return;
    const selectedPhone = normalizeClientPhone(selectedClient.phone);
    const cleanNotes = profileNotes.trim();
    const cleanHaircut = profileHaircutNotes.trim();
    const cleanBirth = profileBirthDate.trim();
    const cleanPrefs = profilePreferences.trim();

    const patch: Partial<Client> = {
      notes: cleanNotes || undefined,
      haircut_notes: cleanHaircut || undefined,
      birth_date: cleanBirth || undefined,
      preferences: cleanPrefs || undefined,
    };

    setClients((prev) => {
      const next = dedupeClients(prev);
      const index = next.findIndex((client) => {
        const clientPhone = normalizeClientPhone(client.phone);
        return selectedPhone ? clientPhone === selectedPhone : client.name.toLowerCase() === selectedClient.name.toLowerCase();
      });

      if (index >= 0) {
        next[index] = { ...next[index], ...patch };
        return next;
      }

      return [{
        ...selectedClient,
        ...patch,
      }, ...next];
    });

    setSelectedClient((current) => current ? { ...current, ...patch } : current);
    setProfileSaveSuccess(true);
    window.setTimeout(() => setProfileSaveSuccess(false), 2500);
  };

  const [nameSaveStatus, setNameSaveStatus] = useState<'idle' | 'loading' | 'success'>('idle');

  const saveClientName = () => {
    if (!selectedClient || nameSaveStatus !== 'idle') return;
    const cleanName = editingName.trim();
    const cleanPhone = editingPhone.trim() || 'Não informado';
    if (!cleanName) return;
    setNameSaveStatus('success');
    // Fecha o editor só depois do feedback, senão o botão some antes do check aparecer.
    window.setTimeout(() => {
      setNameSaveStatus('idle');
      setShowNameEditor(false);
    }, 900);

    const oldName = selectedClient.name;
    const oldPhone = normalizeClientPhone(selectedClient.phone);

    setClients((prev) => {
      const next = dedupeClients(prev);
      const index = next.findIndex((client) => {
        const clientPhone = normalizeClientPhone(client.phone);
        return oldPhone ? clientPhone === oldPhone : client.name.trim().toLowerCase() === oldName.trim().toLowerCase();
      });
      const updated = { ...selectedClient, name: cleanName, phone: cleanPhone, archived: false, archived_at: undefined };
      if (index >= 0) { next[index] = { ...next[index], ...updated }; return next; }
      return [updated, ...next];
    });

    setAppointments((prev) => prev.map((appointment) => {
      const appointmentPhone = normalizeClientPhone(appointment.client_phone);
      const sameClient = oldPhone ? appointmentPhone === oldPhone : String(appointment.client_name || '').trim().toLowerCase() === oldName.trim().toLowerCase();
      return sameClient ? { ...appointment, client_name: cleanName, client_phone: cleanPhone } : appointment;
    }));

    setSelectedClient((current) => current ? { ...current, name: cleanName, phone: cleanPhone } : current);
  };

  const deleteClient = () => {
    if (!selectedClient) return;
    const selectedPhone = normalizeClientPhone(selectedClient.phone);
    const selectedName = selectedClient.name.trim().toLowerCase();
    const archivedAt = new Date().toISOString();

    setClients((prev) => {
      const next = dedupeClients(prev);
      const index = next.findIndex((client) => {
        const clientPhone = normalizeClientPhone(client.phone);
        return selectedPhone
          ? clientPhone === selectedPhone
          : client.name.trim().toLowerCase() === selectedName;
      });

      if (index >= 0) {
        next[index] = { ...next[index], archived: true, archived_at: archivedAt };
        return next;
      }

      return [{ ...selectedClient, archived: true, archived_at: archivedAt }, ...next];
    });

    setWhatsAppClient((current) => current?.id === selectedClient.id ? null : current);
    setShowDeleteConfirm(false);
    setSelectedClient(null);
  };

  const updateInactiveDays = (value: number) => {
    const nextValue: 30 | 45 | 60 = value === 30 || value === 60 ? value : 45;
    setOrg((current) => ({ ...current, crm_inactive_days: nextValue }));
  };

  const adjustLoyaltyPoints = (delta: number) => {
    if (!selectedClient) return;
    const selectedPhone = normalizeClientPhone(selectedClient.phone);
    const selectedName = selectedClient.name.trim().toLocaleLowerCase('pt-BR');
    const updateClient = (client: Client) => ({ ...client, loyalty_points: Math.max(0, Number(client.loyalty_points || 0) + delta) });
    setClients((prev) => prev.map((client) => {
      const sameClient = selectedPhone
        ? normalizeClientPhone(client.phone) === selectedPhone
        : client.name.trim().toLocaleLowerCase('pt-BR') === selectedName;
      return sameClient ? updateClient(client) : client;
    }));
    setSelectedClient((current) => current ? updateClient(current) : current);
  };

  const adjustLoyaltyStamps = (delta: number) => {
    if (!selectedClient) return;
    const selectedPhone = normalizeClientPhone(selectedClient.phone);
    const selectedName = selectedClient.name.trim().toLocaleLowerCase('pt-BR');
    const updateClient = (client: Client) => {
      if (delta > 0) {
        return addLoyaltyStampToClient(client, org).updatedClient;
      } else {
        const cur = Math.max(0, Number(client.loyalty_stamps || 0));
        return { ...client, loyalty_stamps: Math.max(0, cur - 1) };
      }
    };
    setClients((prev) => prev.map((client) => {
      const sameClient = selectedPhone
        ? normalizeClientPhone(client.phone) === selectedPhone
        : client.name.trim().toLocaleLowerCase('pt-BR') === selectedName;
      return sameClient ? updateClient(client) : client;
    }));
    setSelectedClient((current) => current ? updateClient(current) : current);
  };

  const handleManualRedeemReward = () => {
    if (!selectedClient) return;
    const selectedPhone = normalizeClientPhone(selectedClient.phone);
    const selectedName = selectedClient.name.trim().toLocaleLowerCase('pt-BR');
    setClients((prev) => prev.map((client) => {
      const sameClient = selectedPhone
        ? normalizeClientPhone(client.phone) === selectedPhone
        : client.name.trim().toLocaleLowerCase('pt-BR') === selectedName;
      return sameClient ? redeemLoyaltyRewardFromClient(client) : client;
    }));
    setSelectedClient((current) => current ? redeemLoyaltyRewardFromClient(current) : current);
  };

  const assignSubscription = (planId: string) => {
    if (!selectedClient) return;
    const selectedPhone = normalizeClientPhone(selectedClient.phone);
    const update = (client: Client) => ({ ...client, subscription_plan_id: planId || undefined, subscription_started_at: planId ? (client.subscription_plan_id === planId ? client.subscription_started_at : new Date().toISOString()) : undefined, subscription_cycle_start: planId ? (client.subscription_plan_id === planId ? client.subscription_cycle_start : new Date().toISOString()) : undefined, subscription_services_used: planId ? (client.subscription_plan_id === planId ? client.subscription_services_used : 0) : undefined });
    setClients(current => current.map(client => client.id === selectedClient.id && client.org_id === selectedClient.org_id ? update(client) : client));
    setSelectedClient(current => current ? update(current) : current);
  };

  const clientHasRecurringSchedule = (client: Pick<Client, 'name' | 'phone'>) => recurringSchedules.some(schedule => {
    if (schedule.status !== 'ACTIVE' && schedule.status !== 'PAUSED') return false;
    const phone = normalizeClientPhone(client.phone);
    return phone
      ? normalizeClientPhone(schedule.client_phone) === phone
      : schedule.client_name.trim().toLocaleLowerCase('pt-BR') === client.name.trim().toLocaleLowerCase('pt-BR');
  });

  const openRecurringSetup = (client: Client) => {
    const phone = normalizeClientPhone(client.phone);
    const cleanName = client.name.trim().toLocaleLowerCase('pt-BR');
    const existingAppointment = appointments.find(appointment => {
      const apptPhone = normalizeClientPhone(appointment.client_phone);
      return phone && apptPhone
        ? phone === apptPhone
        : appointment.client_name.trim().toLocaleLowerCase('pt-BR') === cleanName;
    });
    const currentDate = localDateKey(new Date());
    const firstBarber = barbers[0];
    const firstService = services[0];
    const seed: Appointment = existingAppointment || {
      id: `fixed-setup-${client.id}`,
      org_id: org.id,
      client_name: client.name,
      client_phone: client.phone,
      service_id: firstService?.id || '',
      service_name: firstService?.name || 'Atendimento',
      barber_id: firstBarber?.id || '',
      barber_name: firstBarber?.full_name || '',
      start_time: '14:00',
      price: Number(firstService?.price || 0),
      status: 'scheduled',
      date: currentDate,
    };
    setRecurringSeedAppointment(seed);
  };

  const handleRecurringCreated = (client: Pick<Client, 'name' | 'phone' | 'org_id'>) => {
    setClients(current => markClientAsFixed(current, { ...client, org_id: client.org_id || org.id }));
    setActiveMainTab('recurring');
    const phone = normalizeClientPhone(client.phone);
    setSelectedClient(current => current && (phone ? normalizeClientPhone(current.phone) === phone : current.name === client.name)
      ? { ...current, fixed_client: true }
      : current);
  };

  const registerSubscriptionUse = () => {
    if (!selectedClient?.subscription_plan_id) return;
    const plan = (org.subscription_plans || []).find(item => item.id === selectedClient.subscription_plan_id);
    if (!plan) return;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const cycleMonth = String(selectedClient.subscription_cycle_start || '').slice(0, 7);
    const used = cycleMonth === currentMonth ? Number(selectedClient.subscription_services_used || 0) : 0;
    if (used >= plan.included_services) return;
    const phone = normalizeClientPhone(selectedClient.phone);
    const update = (client: Client) => ({ ...client, subscription_cycle_start: cycleMonth === currentMonth ? client.subscription_cycle_start : new Date().toISOString(), subscription_services_used: used + 1 });
    setClients(current => current.map(client => phone ? normalizeClientPhone(client.phone) === phone ? update(client) : client : client.id === selectedClient.id ? update(client) : client));
    setSelectedClient(current => current ? update(current) : current);
  };

  const selectedStats = useMemo(() => {
    if (!selectedClient) return null;
    const found = clientsWithStats.find((item) => item.client.id === selectedClient.id);
    if (found) return found.stats;
    const clientApps = getClientAppointmentsFromIndex(selectedClient, appointmentsIndex);
    return getClientCrmStats(selectedClient, clientApps, undefined, true);
  }, [selectedClient, clientsWithStats, appointmentsIndex]);
  const selectedInactive = Boolean(
    selectedStats &&
    !selectedStats.upcomingAppointment &&
    selectedStats.daysSinceLastVisit !== null &&
    selectedStats.daysSinceLastVisit >= inactiveDays,
  );

  return (
    <div className="app-view space-y-6 animate-fadeIn">
      <GlassCard
        material="clear"
        tint={0.84}
        blur={4}
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#121B2E] p-5 sm:p-6 !rounded-[24px] border border-[rgb(0_0_0_/_0.12)] dark:border-[rgb(255_255_255_/_0.12)] shadow-xl"
      >
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-emerald-400" strokeWidth={2.25} />
            Clientes & CRM
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Relacionamento, histórico, preferências e oportunidades para trazer clientes de volta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end">
          <input ref={importInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleImportClients} className="sr-only" aria-label="Importar clientes de uma planilha Excel ou CSV" />
          <GlassButton
            type="button"
            onClick={() => void handleExportClients()}
            disabled={allClients.length === 0}
            material="clear"
            tint={0.68}
            size="md"
            pull={false}
            icon={<Download className="w-4 h-4" strokeWidth={2.25} />}
            iconPosition="start"
            className="!h-auto !min-h-10 flex-1 sm:flex-none !px-4 !py-2.5 bg-slate-800/60 hover:bg-slate-800 text-slate-200 border border-[rgb(255_255_255_/_0.12)] !font-bold !rounded-full !text-xs !gap-1.5"
          >
            Exportar
          </GlassButton>
          <GlassButton
            type="button"
            onClick={() => importInputRef.current?.click()}
            material="clear"
            tint={0.68}
            size="md"
            pull={false}
            icon={<FileSpreadsheet className="w-4 h-4" strokeWidth={2.25} />}
            iconPosition="start"
            className="!h-auto !min-h-10 flex-1 sm:flex-none !px-4 !py-2.5 bg-cyan-400/10 hover:bg-cyan-400/15 text-cyan-200 border border-cyan-400/25 !font-bold !rounded-full !text-xs !gap-1.5"
          >
            Importar Excel
          </GlassButton>
          <GlassButton
            onClick={() => setShowModal(true)}
            material="tinted"
            size="md"
            pull={false}
            icon={<Plus className="w-4 h-4" strokeWidth={2.5} />}
            iconPosition="start"
            className="!h-auto !min-h-10 w-full sm:w-auto !px-5 !py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 !font-bold !rounded-full !text-xs !gap-1.5 shadow-lg shadow-emerald-500/10"
          >
            Novo cliente
          </GlassButton>
        </div>
      </GlassCard>

      {/* ABAS PRINCIPAIS: CRM vs CLIENTES FIXOS */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveMainTab('crm')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
            activeMainTab === 'crm'
              ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/60'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Todos os Clientes & CRM</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-mono">
            {allClients.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('recurring')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
            activeMainTab === 'recurring'
              ? 'bg-purple-500/10 border border-purple-500/30 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/60'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>🔁 Clientes Fixos (Recorrência)</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300 font-mono font-bold">
            {recurringSchedules.length}
          </span>
        </button>
      </div>

      {activeMainTab === 'recurring' ? (
        <AdminRecurringSchedulesManager
          org={org}
          setOrg={setOrg}
          recurringSchedules={recurringSchedules}
          setRecurringSchedules={setRecurringSchedules || (() => {})}
          barbers={barbers}
          services={services}
          clients={clients}
          setClients={setClients}
          onCloudSnapshotCommitted={onCloudSnapshotCommitted}
          appointments={appointments}
        />
      ) : (
        <>
          {importError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{importError}</span>
          </div>
          <button type="button" onClick={() => setImportError('')} className="p-1 rounded-lg text-rose-300 hover:text-white hover:bg-rose-500/20 min-w-[44px] min-h-[44px] inline-flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {importResult && (
        <section className="rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/15 text-emerald-300">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-white">{importResult.summaryMessage}</h3>
                  {importResult.isAppBarberLayout && (
                    <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-cyan-200">
                      Layout AppBarber (24 colunas)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Importação concluída: <strong className="text-emerald-300">{importResult.added} novo{importResult.added === 1 ? '' : 's'}</strong> cadastrado{importResult.added === 1 ? '' : 's'} e <strong className="text-cyan-300">{importResult.updated} atualizado{importResult.updated === 1 ? '' : 's'}</strong> no CRM.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setImportResult(null)}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
              aria-label="Fechar resumo da importação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{importResult.securityNotice}</span>
            </div>
            <span className="text-[11px] text-slate-400">
              Campos seguros importados: Nome, Celular, E-mail, Pontos e Observações.
            </span>
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="stagger-item booking-card rounded-2xl border border-slate-800 bg-[#121B2E] p-4 sm:p-5 shadow-md">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400 font-bold">Base total</p>
          <p className="text-2xl sm:text-3xl font-black text-white mt-1 font-mono">{allClients.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">clientes identificados</p>
        </div>
        <div className="stagger-item booking-card rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4 sm:p-5 shadow-md" style={{ animationDelay: '30ms' }}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-emerald-300 font-bold">Relacionamento ativo</p>
          <p className="text-2xl sm:text-3xl font-black text-emerald-300 mt-1 font-mono">{activeClients.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">recentes ou já agendados</p>
        </div>
        <button
          type="button"
          onClick={() => setFilter('inactive')}
          style={{ animationDelay: '60ms' }}
          className="stagger-item booking-card text-left rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4 sm:p-5 hover:bg-amber-300/10 transition-all shadow-md active:scale-98"
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-amber-200 font-bold">Para reativar</p>
          <p className="text-2xl sm:text-3xl font-black text-amber-200 mt-1 font-mono">{inactiveClients.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">sem voltar há {inactiveDays}+ dias</p>
        </button>
        <div className="stagger-item booking-card rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-4 sm:p-5 shadow-md" style={{ animationDelay: '90ms' }}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-cyan-200 font-bold">Faturamento histórico</p>
          <p className="text-xl sm:text-2xl font-black text-white mt-1 font-mono">
            {formatMoney(clientsWithStats.reduce((sum, item) => sum + item.stats.totalSpent, 0))}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">somente atendimentos concluídos</p>
        </div>
      </div>

      {inactiveClients.length > 0 && (
        <section className="rounded-[24px] border border-[var(--app-border-color)] bg-[var(--app-surface-color)] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-amber-200 font-black">Oportunidades de retorno</p>
              <h3 className="text-base sm:text-lg font-bold text-white mt-1">Clientes que podem receber uma mensagem</h3>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Considerar inativo após</span>
              <select
                value={inactiveDays}
                onChange={(event) => updateInactiveDays(Number(event.target.value))}
                className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                <option value={30}>30 dias</option>
                <option value={45}>45 dias</option>
                <option value={60}>60 dias</option>
              </select>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            {inactiveClients.slice(0, 3).map(({ client, stats }) => (
              <div key={client.id} className="booking-card rounded-2xl border border-slate-800 bg-slate-950/55 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate text-sm">{client.name}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Última visita: {stats.lastVisitLabel}</p>
                  </div>
                  <span className="text-[10px] font-black text-amber-200 bg-amber-300/10 border border-amber-300/20 rounded-full px-2.5 py-0.5 shrink-0 font-mono">
                    {stats.daysSinceLastVisit} dias
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setWhatsAppClient(client)}
                  className="mt-3 w-full rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs font-bold text-emerald-300 flex items-center justify-center gap-2 hover:bg-emerald-400/15 transition-all active:scale-95"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Chamar no WhatsApp
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={2} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, serviço ou profissional..."
            aria-label="Buscar cliente, serviço ou profissional"
            className="w-full bg-[#121B2E] border border-slate-800 rounded-2xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none shadow-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpar busca de clientes"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        <div role="radiogroup" aria-label="Filtrar clientes" className="flex flex-wrap items-center gap-2">
          {([
            ['all', 'Todos', allClients.length],
            ['active', 'Ativos', activeClients.length],
            ['inactive', 'Inativos', inactiveClients.length],
          ] as const).map(([value, label, count]) => {
            const isSelected = filter === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setFilter(value)}
                className={`min-h-10 shrink-0 rounded-[12px] border px-3.5 py-2 text-xs font-bold transition-all active:scale-95 flex items-center gap-2 ${
                  isSelected
                    ? 'border-[var(--brand-color)] bg-[var(--brand-accent-soft)] text-[var(--app-text-primary)]'
                    : 'border-[var(--app-border-color)] bg-[var(--app-surface-color)] text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                <span className={`h-3 w-3 rounded-full border flex items-center justify-center shrink-0 ${isSelected ? 'border-[var(--brand-color)]' : 'border-[var(--app-border-strong)]'}`}>
                  {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-color)]" />}
                </span>
                <span>{label}</span>
                <span className="opacity-70 font-mono">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={filtered.length === 0 ? 'bg-[var(--app-surface-color)] border border-[var(--app-border-color)] rounded-[24px] overflow-hidden' : 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,310px),1fr))] gap-3.5 sm:gap-4'}>
        {filtered.length === 0 ? (
          <div className="p-12 text-center max-w-sm mx-auto space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/80 text-slate-400 flex items-center justify-center mx-auto border border-slate-700/60">
              <Users className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-white text-base">{allClients.length === 0 ? 'Sua base de clientes começa aqui' : 'Nenhum cliente encontrado'}</h4>
            <p className="text-xs text-slate-400">{allClients.length === 0 ? 'Clientes entram sozinhos a cada agendamento. Para começar com a sua base, importe uma planilha.' : 'Ajuste a busca ou o filtro selecionado.'}</p>
            {allClients.length === 0 ? (
              <button type="button" onClick={() => importInputRef.current?.click()} className="mt-2 px-4 py-2.5 bg-cyan-400/10 hover:bg-cyan-400/15 text-cyan-200 border border-cyan-400/25 font-bold rounded-xl text-xs inline-flex items-center gap-2 active:scale-95 transition-all">
                <FileSpreadsheet className="w-4 h-4" /> Importar planilha
              </button>
            ) : (
              (search || filter !== 'all') && (
                <button type="button" onClick={() => { setSearch(''); setFilter('all'); }} className="mt-2 min-h-10 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl text-xs inline-flex items-center gap-2 active:scale-95 transition-all">
                  Limpar filtros
                </button>
              )
            )}
          </div>
        ) : (
          <div className="contents">
            {paginatedClients.map(({ client, stats }, index) => {
              const isInactive = !stats.upcomingAppointment && stats.daysSinceLastVisit !== null && stats.daysSinceLastVisit >= inactiveDays;
              return (
                <article key={client.id} data-client-id={client.id} style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }} className="stagger-item booking-card scroll-mt-28 rounded-3xl border border-slate-800 bg-[#121B2E] p-4 sm:p-5 shadow-md transition hover:border-emerald-500/35 hover:bg-slate-800/25">
                  <button type="button" onClick={() => openProfile(client)} className="flex w-full items-center gap-4 min-w-0 text-left group">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-black text-base shadow-sm shrink-0 group-hover:scale-105 transition-transform">
                      {client.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className="font-bold text-white text-base leading-snug truncate group-hover:text-emerald-400 transition-colors">{client.name}</h4>
                        {isInactive ? (
                          <span className="shrink-0 text-[9px] uppercase tracking-wide font-black text-amber-200 border border-amber-300/20 bg-amber-300/10 rounded-full px-2 py-0.5">Reativar</span>
                        ) : stats.totalVisits > 0 ? (
                          <span className="shrink-0 text-[9px] uppercase tracking-wide font-black text-emerald-300 border border-emerald-400/20 bg-emerald-400/10 rounded-full px-2 py-0.5">Ativo</span>
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
                        <Phone className="w-3 h-3 text-slate-500" /> {client.phone || 'Sem telefone'}
                      </p>
                      {clientHasRecurringSchedule(client) && <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-amber-200"><Star className="h-3 w-3" /> Cliente fixo</p>}
                      <p className="text-[11px] text-cyan-300/80 mt-1 truncate">Preferência: {stats.favoriteService}</p>
                      <p className="text-[10px] text-amber-200 mt-1 flex items-center gap-1 font-bold"><Award className="w-3 h-3" /> {Number(client.loyalty_points || 0)} pontos</p>
                    </div>
                  </button>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800/60 pt-3.5">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Atendimentos</p>
                      <p className="text-sm font-black text-white font-mono mt-0.5">{stats.totalVisits}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Total gasto</p>
                      <p className="text-sm font-black text-emerald-400 font-mono mt-0.5">{formatMoney(stats.totalSpent)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Última visita</p>
                      <p className="text-xs font-bold text-slate-200 mt-0.5">{stats.lastVisitLabel}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 col-span-2">
                      <button
                        type="button"
                        onClick={() => openProfile(client)}
                        className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-emerald-500/40 hover:text-emerald-400 transition-colors active:scale-95"
                      >
                        Ver perfil
                      </button>
                      {!clientHasRecurringSchedule(client) && (
                        <button
                          type="button"
                          onClick={() => openRecurringSetup(client)}
                          className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 text-[11px] font-bold text-amber-200 hover:bg-amber-300/15 transition-colors active:scale-95"
                          title="Configurar dia, horário e frequência fixos"
                        >
                          <Star className="h-3.5 w-3.5" /> Tornar fixo
                        </button>
                      )}
                      {client.phone && client.phone !== 'Não informado' && (
                        <button
                          type="button"
                          onClick={() => setWhatsAppClient(client)}
                          className="p-2 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-xl transition-colors active:scale-95 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                          title="Ações pelo WhatsApp"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {filtered.length > visibleCount && (
        <div className="flex justify-center pt-2 pb-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + 36)}
            className="px-6 py-3 rounded-2xl border border-slate-700/80 bg-slate-900/90 hover:bg-slate-800 text-xs font-bold text-cyan-300 hover:text-white transition-all shadow-md active:scale-95 flex items-center gap-2"
          >
            <span>Carregar mais clientes</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono">
              {filtered.length - visibleCount} restantes
            </span>
          </button>
        </div>
      )}
        </>
      )}

      <WhatsAppActionsModal
        open={Boolean(whatsAppClient)}
        recipientName={whatsAppClient?.name || 'cliente'}
        onClose={() => setWhatsAppClient(null)}
        actions={whatsAppClient ? [
          { action: 'confirm', label: 'Confirmar horário', href: getClientWhatsApp(whatsAppClient, 'confirm') },
          { action: 'reminder', label: 'Lembrar atendimento', href: getClientWhatsApp(whatsAppClient, 'reminder') },
          { action: 'thanks', label: 'Agradecer atendimento', href: getClientWhatsApp(whatsAppClient, 'thanks') },
          { action: 'inactive', label: 'Chamar cliente inativo', href: getClientWhatsApp(whatsAppClient, 'inactive') },
        ] : []}
      />

      {selectedClient && showNameEditor && (
        <Modal label="Editar cliente" onClose={() => setShowNameEditor(false)} className="fixed inset-0 z-[230] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" onClick={() => setShowNameEditor(false)}>
          <div className="modal-shell-fixed w-full max-w-md max-h-[90dvh] rounded-3xl border border-slate-700 bg-[#0b1426] shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="modal-static-header flex items-center justify-between gap-3 border-b border-slate-800 p-4 sm:p-5 bg-[#0b1426]">
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2"><Pencil className="w-4 h-4 text-emerald-400" /> Editar cliente</h3>
                <p className="text-xs text-slate-400 mt-1">Edite nome e telefone sem perder histórico, atendimentos ou valores.</p>
              </div>
              <button aria-label="Fechar janela" type="button" onClick={() => setShowNameEditor(false)} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="modal-scroll-body p-4 sm:p-5 space-y-3.5">
              <div>
                <label htmlFor="clientes-field-1" className="block text-xs font-semibold text-slate-300 mb-1.5">Nome do cliente</label>
                <input id="clientes-field-1"
                  autoFocus
                  type="text"
                  value={editingName}
                  onChange={(event) => setEditingName(event.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Enter') saveClientName(); }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="clientes-field-2" className="block text-xs font-semibold text-slate-300 mb-1.5">WhatsApp / Telefone</label>
                <input id="clientes-field-2" type="tel" value={editingPhone} onChange={(event) => setEditingPhone(event.target.value)} placeholder="(84) 99999-0000" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500" />
              </div>
            </div>
            <div className="modal-static-footer flex justify-end gap-2 border-t border-slate-800 bg-[#0b1426] p-4 sm:p-5">
              <button type="button" onClick={() => setShowNameEditor(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-medium hover:bg-slate-700">Cancelar</button>
              <ActionButton
              type="button"
              onClick={saveClientName}
              status={nameSaveStatus}
              disabled={!editingName.trim()}
              loadingLabel="Salvando..."
              successLabel="Salvo"
              className="px-5 py-2 bg-emerald-500 text-slate-950 text-xs font-black disabled:opacity-40 flex items-center gap-2 hover:bg-emerald-400 rounded-xl shadow-sm active:scale-95"
            >
              Salvar cliente
            </ActionButton>
            </div>
          </div>
        </Modal>
      )}

      {selectedClient && showDeleteConfirm && (
        <Modal label="Excluir cliente" onClose={() => setShowDeleteConfirm(false)} className="fixed inset-0 z-[240] app-mobile-modal bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" onClick={() => setShowDeleteConfirm(false)}>
          <div className="modal-shell-fixed w-full max-w-md rounded-3xl border border-rose-500/25 bg-[#0b1426] shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="modal-scroll-body p-5 sm:p-6 space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-rose-400/10 border border-rose-400/20 flex items-center justify-center text-rose-300">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-black text-white">Excluir {selectedClient.name}?</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                O cliente será removido da lista e do CRM. <strong className="text-slate-200">Os agendamentos, atendimentos e registros financeiros serão preservados</strong> para não alterar o histórico do estabelecimento.
              </p>
              <p className="text-xs text-slate-500">Se esse telefone fizer um novo agendamento no futuro, o cadastro poderá ser criado novamente automaticamente.</p>
            </div>
            <div className="modal-static-footer flex justify-end gap-2 border-t border-slate-800 bg-[#0b1426] p-4 sm:p-5">
              <button type="button" onClick={() => setShowDeleteConfirm(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-medium hover:bg-slate-700">Cancelar</button>
              <button type="button" onClick={deleteClient} className="px-5 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs font-black flex items-center justify-center gap-2 rounded-xl shadow-sm active:scale-95"><Trash2 className="w-3.5 h-3.5" /> Excluir cliente</button>
            </div>
          </div>
        </Modal>
      )}

      {selectedClient && selectedStats && (
        <Modal label="Detalhes do cliente" onClose={() => setSelectedClient(null)} className="fixed inset-0 z-[220] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="modal-shell-fixed w-full max-w-4xl max-h-[88dvh] rounded-3xl border border-slate-700 bg-[#0b1426] shadow-2xl">
            <div className="modal-static-header bg-[#0b1426]/95 backdrop-blur-xl border-b border-slate-800 p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black text-lg shrink-0">
                  {selectedClient.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg sm:text-xl font-black text-white truncate">{selectedClient.name}</h3>
                    {(() => {
                      const bdayStatus = getBirthdayStatus(selectedClient.birth_date || profileBirthDate);
                      if (bdayStatus === 'today') {
                        return (
                          <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 text-[10px] font-black flex items-center gap-1 animate-pulse">
                            <Cake className="w-3 h-3 text-pink-400" />
                            <span>Aniversário Hoje! 🎂</span>
                          </span>
                        );
                      }
                      if (bdayStatus === 'this_month') {
                        return (
                          <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30 text-[10px] font-bold flex items-center gap-1">
                            <Cake className="w-3 h-3 text-violet-400" />
                            <span>Aniversariante do Mês 🎈</span>
                          </span>
                        );
                      }
                      return null;
                    })()}
                    {selectedStats.totalVisits === 0 && !selectedStats.upcomingAppointment ? (
                      <span className="text-[9px] uppercase tracking-wider font-black text-cyan-200 border border-cyan-400/25 bg-cyan-400/10 rounded-full px-2 py-0.5">Novo cliente</span>
                    ) : selectedInactive ? (
                      <span className="text-[9px] uppercase tracking-wider font-black text-amber-200 border border-amber-300/25 bg-amber-300/10 rounded-full px-2 py-0.5">Cliente inativo</span>
                    ) : (
                      <span className="text-[9px] uppercase tracking-wider font-black text-emerald-300 border border-emerald-400/25 bg-emerald-400/10 rounded-full px-2 py-0.5">Relacionamento ativo</span>
                    )}
                    {clientHasRecurringSchedule(selectedClient) && <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-0.5 text-[9px] font-black uppercase text-amber-200">Cliente fixo</span>}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-emerald-400" /> {selectedClient.phone}</p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 shrink-0">
                {!clientHasRecurringSchedule(selectedClient) && <button type="button" onClick={() => openRecurringSetup(selectedClient)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 text-xs font-bold text-amber-200 hover:bg-amber-300/15"><Star className="h-4 w-4" />Tornar fixo</button>}
                <button
                  type="button"
                  onClick={() => { setEditingName(selectedClient.name); setEditingPhone(selectedClient.phone || ''); setShowNameEditor(true); }}
                  className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-700/60 transition-colors min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                  title="Editar cliente"
                  aria-label="Editar cliente"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-2 rounded-xl text-rose-300 hover:text-white hover:bg-rose-950/30 border border-rose-800/40 transition-colors min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                  title="Excluir cliente"
                  aria-label="Excluir cliente"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button aria-label="Fechar janela" onClick={() => setSelectedClient(null)} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"><X className="w-5 h-5" /></button>
              </div>
            </div>

            <div className="modal-scroll-body p-4 sm:p-6 space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 shadow-sm">
                  <CalendarDays className="w-4 h-4 text-cyan-300" />
                  <p className="text-2xl font-black text-white mt-2 font-mono">{selectedStats.totalVisits}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 mt-1 font-semibold">Atendimentos concluídos</p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 shadow-sm">
                  <WalletCards className="w-4 h-4 text-emerald-400" />
                  <p className="text-xl font-black text-emerald-400 mt-2 font-mono">{formatMoney(selectedStats.totalSpent)}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 mt-1 font-semibold">Total gasto</p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 shadow-sm">
                  <TrendingUp className="w-4 h-4 text-blue-300" />
                  <p className="text-xl font-black text-white mt-2 font-mono">{formatMoney(selectedStats.averageTicket)}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 mt-1 font-semibold">Ticket médio</p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 shadow-sm">
                  <Clock3 className="w-4 h-4 text-amber-300" />
                  <p className="text-base font-black text-white mt-2">{selectedStats.lastVisitLabel}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 mt-1 font-semibold">Última visita</p>
                </div>
                <div className="rounded-2xl border border-orange-400/15 bg-orange-400/5 p-4 shadow-sm">
                  <UserX className="w-4 h-4 text-orange-300" />
                  <p className="text-2xl font-black text-orange-300 mt-2 font-mono">{selectedStats.noShowCount}</p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400 mt-1 font-semibold">Não compareceu</p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 flex items-start gap-3 shadow-sm">
                  <div className="w-9 h-9 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center shrink-0"><Scissors className="w-4 h-4 text-cyan-200" /></div>
                  <div className="min-w-0"><p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Serviço preferido</p><p className="text-sm font-bold text-white mt-1">{selectedStats.favoriteService}</p></div>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 flex items-start gap-3 shadow-sm">
                  <div className="w-9 h-9 rounded-xl bg-violet-400/10 border border-violet-400/20 flex items-center justify-center shrink-0"><Star className="w-4 h-4 text-violet-200" /></div>
                  <div className="min-w-0"><p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Profissional mais procurado</p><p className="text-sm font-bold text-white mt-1">{selectedStats.favoriteBarber}</p></div>
                </div>
              </div>

              {/* CARTÃO FIDELIDADE DIGITAL */}
              {org.loyalty_enabled !== false && (
                <div className="space-y-3">
                  <LoyaltyCardWidget
                    client={selectedClient}
                    org={org}
                    canRedeem={Number(selectedClient.loyalty_rewards_available || 0) > 0}
                    onRedeem={handleManualRedeemReward}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => adjustLoyaltyStamps(1)}
                      className="flex-1 py-2 px-3 rounded-xl border border-amber-400/25 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+1 Carimbo / Selo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustLoyaltyStamps(-1)}
                      className="py-2 px-3 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-bold active:scale-95 transition-all"
                      title="Remover 1 carimbo do cartão"
                    >
                      -1 Selo
                    </button>
                    {Number(selectedClient.loyalty_rewards_available || 0) > 0 && (
                      <button
                        type="button"
                        onClick={handleManualRedeemReward}
                        className="py-2 px-3 rounded-xl border border-emerald-500/30 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>Resgatar Recompensa</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <section className="rounded-[20px] border border-[var(--app-border-color)] bg-[var(--app-surface-dark)] p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-300/10 text-amber-200"><Award className="w-5 h-5" /></div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-200">Fidelidade inteligente</p>
                      <h4 className="mt-1 text-base font-black text-white">{Number(selectedClient.loyalty_points || 0)} pontos disponíveis</h4>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">Retornos concluídos ganham 10 pontos automaticamente. Some indicações, compras e eventos aqui; prefira recompensas de experiência em vez de desconto.</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-200/80">Troca: 100 pts = experiência premium</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: 'Indicação', points: 20 },
                    { label: 'Compra', points: 10 },
                    { label: 'Evento', points: 15 },
                    { label: 'Ajuste', points: 5 },
                  ].map(({ label, points }) => <button key={label} type="button" onClick={() => adjustLoyaltyPoints(points)} className="rounded-xl border border-amber-300/15 bg-slate-950/35 px-2 py-2 text-left transition hover:bg-amber-300/10 active:scale-95"><span className="block text-[10px] font-bold text-slate-300">+{points} {label}</span><span className="mt-0.5 block text-[9px] text-slate-500">Adicionar pontos</span></button>)}
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {[
                    { label: 'Café premium', points: 25 },
                    { label: 'Upgrade de barba', points: 60 },
                    { label: 'Limpeza de pele', points: 100 },
                  ].map(({ label, points }) => {
                    const canRedeem = Number(selectedClient.loyalty_points || 0) >= points;
                    return <button key={label} type="button" disabled={!canRedeem} onClick={() => adjustLoyaltyPoints(-points)} className="flex items-center justify-between rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-40 hover:bg-emerald-400/10 active:scale-95"><span className="flex items-center gap-2 text-[10px] font-bold text-[var(--app-text-primary)]"><Gift className="w-3.5 h-3.5 text-emerald-300" />{label}</span><span className="text-[10px] font-black text-emerald-300">{points} pts</span></button>;
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-violet-600/25 bg-violet-500/10 dark:border-violet-400/20 dark:bg-violet-400/[0.05] p-4 sm:p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-700 dark:text-violet-200">Clube de Assinaturas</p>
                <div className="mt-3 flex flex-col sm:flex-row gap-2 sm:items-center"><select value={(org.subscription_plans || []).some(plan => plan.id === selectedClient.subscription_plan_id && plan.active !== false) ? selectedClient.subscription_plan_id : ''} onChange={event => assignSubscription(event.target.value)} className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"><option value="">Cliente sem assinatura</option>{(org.subscription_plans || []).filter(plan => plan.active !== false).map(plan => <option key={plan.id} value={plan.id}>{plan.name} · R$ {plan.monthly_price.toFixed(2).replace('.', ',')}/mês</option>)}</select>{selectedClient.subscription_plan_id && (org.subscription_plans || []).some(plan => plan.id === selectedClient.subscription_plan_id) && <span className="text-[10px] text-violet-700 dark:text-violet-200">Ativo desde {new Date(selectedClient.subscription_started_at || Date.now()).toLocaleDateString('pt-BR')}</span>}</div>
                {selectedClient.subscription_plan_id && (() => { const plan = (org.subscription_plans || []).find(item => item.id === selectedClient.subscription_plan_id); if (!plan) return null; const currentMonth = new Date().toISOString().slice(0, 7); const used = String(selectedClient.subscription_cycle_start || '').slice(0, 7) === currentMonth ? Number(selectedClient.subscription_services_used || 0) : 0; const remaining = Math.max(0, plan.included_services - used); return <div className="mt-3 rounded-xl bg-slate-950/60 border border-violet-400/15 p-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-300"><strong className="text-violet-700 dark:text-violet-200">Ciclo atual:</strong> {used}/{plan.included_services} usado(s) · {remaining} restante(s)</p><button type="button" disabled={remaining <= 0} onClick={registerSubscriptionUse} className="rounded-lg bg-violet-400 px-3 py-2 text-[10px] font-black text-slate-950 disabled:opacity-40">Registrar uso</button></div>; })()}
                {!org.subscription_plans?.length && <p className="mt-2 text-[10px] text-slate-500">Crie planos na aba Assinaturas para vinculá-los aos clientes.</p>}
              </section>

              {selectedStats.upcomingAppointment && (
                <div className="rounded-2xl border border-cyan-400/25 bg-cyan-400/5 p-4 sm:p-5 shadow-sm">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-cyan-200 font-black">Próximo atendimento</p>
                  <div className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-black text-white">{selectedStats.upcomingAppointment.service_name}</p>
                      <p className="text-xs text-slate-400 mt-1">com {selectedStats.upcomingAppointment.barber_name}</p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-black text-cyan-200 font-mono">{selectedStats.upcomingAppointment.date ? new Date(`${selectedStats.upcomingAppointment.date}T12:00:00`).toLocaleDateString('pt-BR') : ''}</p>
                      <p className="text-xl font-black text-white font-mono">{selectedStats.upcomingAppointment.start_time}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4">
                <section className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 sm:p-5 shadow-sm space-y-4">
                  {/* FICHA TÉCNICA DO CORTE */}
                  <div className="client-profile-haircut-card bg-[var(--app-surface-color)] border border-[var(--app-border-color)] rounded-[18px] p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center">
                        <Scissors className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-amber-300 uppercase tracking-wider">Ficha Técnica do Corte</h4>
                        <p className="text-[10px] text-slate-400">Pentes, degradê, altura da tesoura e fórmula na cadeira.</p>
                      </div>
                    </div>
                    <textarea
                      value={profileHaircutNotes}
                      onChange={(e) => setProfileHaircutNotes(e.target.value)}
                      rows={3}
                      placeholder="Ex: Fade navalhado zero alta, disfarce com 1.5, topo tesoura 3 dedos, acabamento na shaver..."
                      className="w-full rounded-xl border border-amber-500/30 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-400 resize-y font-mono leading-relaxed"
                    />
                  </div>

                  {/* ANIVERSÁRIO E PREFERÊNCIAS */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Cake className="w-3 h-3 text-pink-400" />
                        Data de Aniversário
                      </label>
                      <input
                        type="date"
                        value={profileBirthDate}
                        onChange={(e) => setProfileBirthDate(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                      />
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-cyan-400" />
                        Preferências na Cadeira
                      </label>
                      <input
                        type="text"
                        value={profilePreferences}
                        onChange={(e) => setProfilePreferences(e.target.value)}
                        placeholder="Ex: Café sem açúcar, silêncio..."
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* OBSERVAÇÕES GERAIS */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1.5">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Observações internas da equipe</p>
                    <textarea
                      value={profileNotes}
                      onChange={(event) => setProfileNotes(event.target.value)}
                      rows={2}
                      placeholder="Ex: Costuma vir sextas no fim da tarde, prefere atendimento rápido..."
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 resize-y"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {profileSaveSuccess ? (
                      <span className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 animate-fadeIn">
                        <CheckCircle2 className="w-4 h-4" /> Ficha atualizada com sucesso!
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500">Alterações salvas no CRM do estabelecimento.</span>
                    )}

                    <button
                      type="button"
                      onClick={saveNotes}
                      className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-2 text-xs flex items-center gap-2 transition-all active:scale-95 shadow-md shadow-emerald-500/20"
                    >
                      <Save className="w-3.5 h-3.5" /> Salvar Ficha & Dados
                    </button>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-800 bg-slate-950/35 p-4 min-w-0 shadow-sm">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div><p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">Histórico do cliente</p><p className="text-xs text-slate-400 mt-1">Últimos agendamentos e atendimentos.</p></div>
                    <History className="w-4 h-4 text-slate-500" />
                  </div>
                  {selectedStats.appointments.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">Ainda não existem atendimentos para este cliente.</div>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {selectedStats.appointments.slice(0, 12).map((appointment) => {
                        const meta = statusMeta(appointment.status);
                        return (
                          <div key={appointment.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">{appointment.service_name}</p>
                              <p className="text-[11px] text-slate-400 mt-1 truncate">{appointment.barber_name} • {appointment.date ? new Date(`${appointment.date}T12:00:00`).toLocaleDateString('pt-BR') : 'Sem data'} às {appointment.start_time}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-black uppercase ${meta.className}`}>{meta.label}</span>
                              <p className="text-xs font-bold text-emerald-400 mt-1 font-mono">{formatMoney(appointment.price || 0)}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 border-t border-slate-800 pt-4">
                <button type="button" onClick={() => setWhatsAppClient(selectedClient)} className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-3 text-xs font-black flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"><MessageSquare className="w-4 h-4" /> Ações no WhatsApp</button>
                {selectedStats.totalVisits === 0 && !selectedStats.upcomingAppointment ? (
                  <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-4 py-3 text-xs text-cyan-200 flex items-center gap-2"><UserRound className="w-4 h-4" /> Cliente cadastrado, ainda sem atendimento concluído.</div>
                ) : selectedInactive ? (
                  <div className="rounded-xl border border-amber-600/30 bg-amber-500/15 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-300/20 dark:bg-amber-300/5 dark:text-amber-100 flex items-center gap-2"><UserMinus className="w-4 h-4" /> Há {selectedStats.daysSinceLastVisit} dias sem atendimento concluído.</div>
                ) : (
                  <div className="rounded-xl border border-emerald-600/25 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-400/20 dark:bg-emerald-400/5 dark:text-emerald-200 flex items-center gap-2"><UserCheck className="w-4 h-4" /> Cliente dentro da janela ativa de relacionamento.</div>
                )}
              </div>
            </div>
            <div className="modal-static-footer sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t border-slate-800 bg-[#0b1426]/95 p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button type="button" onClick={() => setSelectedClient(null)} className="min-h-11 rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 transition-colors">
                Fechar
              </button>
              <button type="button" onClick={saveNotes} className="min-h-11 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400 flex items-center gap-2 transition-all active:scale-95 shadow-sm">
                <Save className="w-4 h-4" /> Salvar ficha
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showModal && (
        <Modal label="Cadastrar cliente" onClose={() => setShowModal(false)} className="fixed inset-0 z-[220] app-mobile-modal bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="modal-shell-fixed bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full shadow-2xl animate-fadeIn max-h-[90dvh]">
            <div className="modal-static-header flex justify-between items-center border-b border-slate-800 p-4 sm:p-5 bg-slate-900">
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2"><UserRound className="w-5 h-5 text-emerald-400" /> Novo cliente</h3>
              <button aria-label="Fechar janela" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleAddClient} className="flex min-h-0 flex-1 flex-col">
              <div className="modal-scroll-body p-4 sm:p-5 space-y-3.5">
                <div>
                  <label htmlFor="clientes-field-3" className="block text-xs font-semibold text-slate-300 mb-1">Nome completo *</label>
                  <input id="clientes-field-3" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Gabriel Moreira" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
                </div>
                <div>
                  <label htmlFor="clientes-field-4" className="block text-xs font-semibold text-slate-300 mb-1">WhatsApp / Telefone</label>
                  <input id="clientes-field-4" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(84) 99999-0000" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none" />
                </div>
              </div>
              <div className="modal-static-footer flex justify-end gap-2 p-4 sm:p-5 border-t border-slate-800 bg-slate-900">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-medium hover:bg-slate-700">Cancelar</button>
                <button type="submit" className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-sm active:scale-95">Cadastrar cliente</button>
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
          setRecurringSchedules={setRecurringSchedules || (() => {})}
          appointments={appointments}
          onClose={() => setRecurringSeedAppointment(null)}
          onSuccess={(schedule) => handleRecurringCreated({ name: schedule.client_name, phone: schedule.client_phone, org_id: org.id })}
        />
      )}
    </div>
  );
};
