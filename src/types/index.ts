export type StaffRole = 'owner' | 'admin' | 'barber';
export type BusinessType = 'barbershop' | 'salon';

export interface StaffPermissions {
  dashboard: boolean;
  atendimentos: boolean;
  agenda: boolean;
  caixa: boolean;
  clientes: boolean;
  relatorios: boolean;
  ajustes: boolean;
  equipe: boolean;
  usuarios: boolean;
  products: boolean;
}

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  active: boolean;
  barber_id?: string;
  permissions: StaffPermissions;
  created_at?: string;
  last_login_at?: string;
}

export interface CurrentUser {
  email: string;
  name: string;
  role: StaffRole;
  barber_id?: string;
  permissions: StaffPermissions;
}

export interface Service {
  id: string;
  org_id?: string;
  name: string;
  /** Texto curto exibido no catálogo e na página pública de agendamento. */
  description?: string;
  /** Selo opcional para experiências, planos e novidades. */
  badge?: string;
  price: number;
  duration_minutes: number;
  category: string;
  active: boolean;
}

export interface Product {
  id: string;
  org_id?: string;
  name: string;
  description?: string;
  price: number;
  cost?: number;
  stock: number;
  category: string;
  sku?: string;
  image_url?: string;
  active: boolean;
  public_visible: boolean;
}

export interface ProductSaleItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  cost?: number;
}

export interface ProductSale {
  id: string;
  org_id?: string;
  origin: 'internal' | 'public';
  status: 'pending' | 'completed' | 'canceled';
  items: ProductSaleItem[];
  total: number;
  customer_name?: string;
  customer_phone?: string;
  payment_method?: 'pix' | 'credit' | 'debit' | 'cash';
  date: string;
  time: string;
  created_at: string;
  completed_at?: string;
  canceled_at?: string;
  payment_url?: string;
  payment_provider?: 'infinitepay';
}

export interface CommandServiceItem {
  service_id: string;
  name: string;
  price: number;
  duration_minutes: number;
}

export interface CommandProductItem extends ProductSaleItem {}

/**
 * Comanda operacional. Ela é o rascunho do consumo no salão; ao ser fechada,
 * gera os lançamentos que já alimentam Caixa, Relatórios e estoque.
 */
export interface ServiceCommand {
  id: string;
  org_id?: string;
  status: 'open' | 'closed' | 'canceled';
  client_name: string;
  client_phone?: string;
  barber_id?: string;
  barber_name?: string;
  service_items: CommandServiceItem[];
  product_items: CommandProductItem[];
  payment_method?: 'pix' | 'credit' | 'debit' | 'cash';
  notes?: string;
  linked_appointment_id?: string;
  opened_at: string;
  closed_at?: string;
  canceled_at?: string;
}

export interface Barber {
  id: string;
  org_id?: string;
  full_name: string;
  role: string;
  commission_rate: number;
  /** Atende sozinho: o dono é o próprio barbeiro. A comissão fica zerada e o caixa não a desconta. */
  solo_owner?: boolean;
  avatar_url?: string;
  /** Apresentação pública do profissional. Não incluir dados privados. */
  bio?: string;
  /** Especialidades informativas; não restringem o agendamento. */
  specialties?: string[];
  phone: string;
  active?: boolean;
}

export interface AppointmentServiceItem {
  id: string;
  name: string;
  price: number;
  duration_minutes: number;
  category?: string;
}

export interface Appointment {
  id: string;
  org_id?: string;
  client_name: string;
  client_phone: string;
  service_id?: string;
  service_name: string;
  services?: AppointmentServiceItem[];
  duration_minutes?: number;
  barber_id: string;
  barber_name: string;
  start_time: string;
  price: number;
  status: 'scheduled' | 'confirmed' | 'arrived' | 'in_progress' | 'completed' | 'no_show' | 'canceled';
  payment_method?: 'pix' | 'credit' | 'debit' | 'cash';
  date?: string;
  created_at?: string;
  reminder_sent_at?: string;
  loyalty_reward_applied?: boolean;
  notes?: string;
  recurring_id?: string;
  is_rescheduled?: number | boolean;
  original_date?: string;
  cancellation_feedback?: string;
}

export type RecurringFrequency = 'WEEKLY' | 'BIWEEKLY';
export type RecurringStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED';

export interface RecurringSchedule {
  id: string;
  tenant_id: string;
  client_phone: string;
  client_name: string;
  professional_id: string;
  service_id: string;
  day_of_week: number; // 0 (Domingo) a 6 (Sábado)
  start_time: string; // "HH:mm"
  frequency: RecurringFrequency; // 'WEEKLY' | 'BIWEEKLY'
  anchor_date: string; // "YYYY-MM-DD"
  status: RecurringStatus; // 'ACTIVE' | 'PAUSED' | 'CANCELLED'
  created_at?: string;
  professional_name?: string;
  service_name?: string;
  price?: number;
  duration_minutes?: number;
}

export type WaitlistPeriod = 'morning' | 'afternoon' | 'evening' | 'any';
export type WaitlistStatus = 'waiting' | 'notified' | 'claimed' | 'cancelled';

export interface WaitlistEntry {
  id: string;
  org_id?: string;
  client_name: string;
  client_phone: string;
  service_id?: string;
  service_name?: string;
  barber_id?: string;
  barber_name?: string;
  preferred_date: string;
  preferred_period?: WaitlistPeriod;
  notes?: string;
  status: WaitlistStatus;
  created_at: string;
  notified_at?: string;
  claimed_at?: string;
}

export interface Client {
  id: string;
  org_id?: string;
  name: string;
  phone: string;
  email?: string;
  total_visits: number;
  total_spent: number;
  last_visit?: string;
  notes?: string;
  /** Ficha técnica do corte: pentes utilizados, estilo de degradê, acabamento */
  haircut_notes?: string;
  /** Data de aniversário (AAAA-MM-DD ou DD/MM) para alertas de aniversariante */
  birth_date?: string;
  /** Preferências de atendimento: café, silêncio, produtos favoritos */
  preferences?: string;
  /** Saldo do programa de fidelidade. Pontos são controlados pela equipe no CRM. */
  loyalty_points?: number;
  /** Carimbos/selos acumulados no cartão fidelidade atual (0 até meta). */
  loyalty_stamps?: number;
  /** Quantidade de cortes/recompensas gratuitas acumuladas para resgatar. */
  loyalty_rewards_available?: number;
  /** Total histórico de recompensas resgatadas pelo cliente. */
  loyalty_total_redeemed?: number;
  subscription_plan_id?: string;
  subscription_started_at?: string;
  subscription_cycle_start?: string;
  subscription_services_used?: number;
  fixed_client?: boolean;
  archived?: boolean;
  archived_at?: string;
}

export type AppNotificationType =
  | 'new_appointment'
  | 'appointment_canceled'
  | 'appointment_rescheduled'
  | 'appointment_completed'
  | 'appointment_confirmed'
  | 'appointment_arrived'
  | 'appointment_started'
  | 'appointment_no_show'
  | 'product_order'
  | 'waitlist_entry'
  | 'recurring_freed'
  | 'recurring_rescheduled';

export interface AppNotification {
  id: string;
  org_id?: string;
  type: AppNotificationType;
  title: string;
  message: string;
  created_at: string;
  read_at?: string;
  appointment_id?: string;
  client_id?: string;
  client_name?: string;
  client_phone?: string;
  barber_id?: string;
  wa_link?: string;
  broadcast_text?: string;
  freed_date?: string;
  freed_time?: string;
  target_tab?: 'agenda' | 'atendimentos' | 'clientes' | 'relatorios' | 'produtos';
}

export interface CashTransaction {
  id: string;
  org_id?: string;
  type: 'income' | 'expense' | 'commission';
  amount: number;
  description: string;
  payment_method: 'pix' | 'credit' | 'debit' | 'cash';
  date: string;
  time: string;
  appointment_id?: string;
  barber_id?: string;
}

export interface BusinessClosurePeriod {
  id: string;
  date: string;
  start?: string;
  end?: string;
  all_day?: boolean;
  reason?: string;
}

export interface CashMovement {
  id: string;
  type: 'entry' | 'withdrawal';
  amount: number;
  description: string;
  date: string;
  time: string;
  created_at: string;
}

export interface PublicGalleryImage {
  id: string;
  image_url: string;
  caption?: string;
  alt_text?: string;
}

export interface OrganizationSocialLinks {
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  youtube?: string;
  website?: string;
  maps?: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  monthly_price: number;
  included_services: number;
  benefits?: string;
  active: boolean;
}

export interface WhatsAppConnection {
  tenantId: string;
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  phoneNumberId?: string;
  businessAccountId?: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  connectedAt?: string;
  lastSyncAt?: string;
}

export interface Organization {
  whatsapp_connection?: WhatsAppConnection;
  id: string;
  name: string;
  business_type?: BusinessType;
  owner_name?: string;
  email?: string;
  password?: string;
  slug: string;
  phone: string;
  pix_key?: string;
  pix_holder?: string;
  infinitepay_handle?: string;
  address?: string;
  city?: string;
  state?: string;
  neighborhood?: string;
  /** Exibição pública no diretório; desativada por padrão. */
  directory_visible?: boolean;
  /** Coordenadas internas para busca por proximidade; nunca são retornadas publicamente. */
  directory_latitude?: number;
  directory_longitude?: number;
  primary_color: string;
  theme_palette?: string;
  timezone?: string;
  open_hour?: string;
  close_hour?: string;
  break_enabled?: boolean;
  break_start?: string;
  break_end?: string;
  /** Distribui novos encaixes entre os profissionais ativos. */
  rotation_enabled?: boolean;
  rotation_last_barber_id?: string;
  /** Programa de Cartão Fidelidade Digital da Barbearia */
  loyalty_enabled?: boolean;
  loyalty_target_stamps?: number;
  loyalty_reward_description?: string;
  subscription_plans?: SubscriptionPlan[];
  closed_periods?: BusinessClosurePeriod[];
  cover_image_url?: string;
  logo_image_url?: string;
  public_gallery?: PublicGalleryImage[];
  social_links?: OrganizationSocialLinks;
  whatsapp_confirm_template?: string;
  whatsapp_reminder_template?: string;
  whatsapp_thanks_template?: string;
  whatsapp_inactive_template?: string;
  recurring_whatsapp_notify_client?: boolean;
  recurring_whatsapp_notify_barber?: boolean;
  tv_enabled?: boolean;
  /** Recurso TV liberado manualmente pelo administrador após pagamento. */
  tv_paid_enabled?: boolean;
  /** Ativação de WhatsApp Oficial liberada manualmente pelo administrador para conta com 1 profissional. */
  whatsapp_paid_enabled?: boolean;
  tv_trial_ends_at?: string;
  tv_youtube_url?: string;
  tv_media_type?: 'youtube' | 'spotify' | 'apple_music' | 'audio' | 'institutional';
  tv_media_url?: string;
  tv_visual_mode?: 'player_queue' | 'brand_queue' | 'brand_products_queue';
  tv_animations?: boolean;
  tv_notice?: string;
  tv_show_client_names?: boolean;
  tv_show_prices?: boolean;
  tv_sound_enabled?: boolean;
  tv_sound_volume?: number;
  tv_sound_style?: 'bell' | 'soft' | 'attention';
  crm_inactive_days?: 30 | 45 | 60;
  account_status?: 'active' | 'trial' | 'suspended';
  plan?: import('../utils/tenantPlan').TenantPlan;
  subscription_due_date?: string;
  created_at?: string;
  last_login_at?: string;
  cash_movements?: CashMovement[];
}

export type TabType = 
  | 'dashboard' 
  | 'atendimentos' 
  | 'agenda' 
  | 'comandas'
  | 'assinaturas'
  | 'campanhas'
  | 'caixa' 
  | 'clientes' 
  | 'produtos'
  | 'relatorios'
  | 'ajustes' 
  | 'booking' 
  | 'auth';
