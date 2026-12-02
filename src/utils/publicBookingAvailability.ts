import type { Appointment, Barber, Organization, RecurringSchedule, Service } from '../types';
import { generateBusinessSlots, isBookableBusinessDateTime, timeToMinutes } from './scheduling';
import { isRecurringSlotOccupied } from './recurringSchedules';

export type PublicBookingDateStatus = 'available' | 'unavailable' | 'closed';

export const isPublicTimeSlotOccupied = (
  slotTime: string,
  candidateDurationMinutes: number,
  barberId: string,
  dateStr: string,
  appointments: Appointment[],
  excludeAppointmentId?: string,
  recurringSchedules?: RecurringSchedule[],
  services?: Service[]
): boolean => {
  const candidateStart = timeToMinutes(slotTime);
  const candidateEnd = candidateStart + (candidateDurationMinutes || 30);

  // 1. Verifica ocupação em agendamentos normais ou exceções remarcadas
  const isOccupiedByAppointment = appointments.some((appointment) => {
    if (excludeAppointmentId && appointment.id === excludeAppointmentId) return false;
    if (appointment.status === 'canceled' || (appointment.status as string) === 'cancelled' || appointment.status === 'no_show') return false;
    if (appointment.barber_id !== barberId) return false;
    if ((appointment.date || dateStr) !== dateStr) return false;

    const appointmentStart = timeToMinutes(appointment.start_time);
    const appointmentDuration = appointment.duration_minutes
      || appointment.services?.reduce((sum, service) => sum + (service.duration_minutes || 30), 0)
      || 30;
    const appointmentEnd = appointmentStart + appointmentDuration;
    return candidateStart < appointmentEnd && appointmentStart < candidateEnd;
  });

  if (isOccupiedByAppointment) return true;

  // 2. Verifica ocupação por contratos de Clientes Fixos (com liberação se cancelou/remarcou)
  if (recurringSchedules && recurringSchedules.length > 0) {
    if (isRecurringSlotOccupied(slotTime, candidateDurationMinutes, barberId, dateStr, recurringSchedules, appointments, services)) {
      return true;
    }
  }

  return false;
};

export const getPublicBookingDateStatus = ({
  org,
  services,
  barbers,
  appointments,
  dateStr,
  now = new Date(),
  recurringSchedules,
  durationMinutes,
}: {
  org: Organization;
  services: Service[];
  barbers: Barber[];
  appointments: Appointment[];
  dateStr: string;
  now?: Date;
  recurringSchedules?: RecurringSchedule[];
  durationMinutes?: number;
}): PublicBookingDateStatus => {
  if (org.closed_periods?.some((period) => period?.date === dateStr && period.all_day === true)) return 'closed';

  const activeServices = services.filter((service) => service.active !== false);
  const activeBarbers = barbers.filter((barber) => barber.active !== false);
  if (activeServices.length === 0 || activeBarbers.length === 0) return 'unavailable';

  // Usa a duração selecionada pelo cliente ou, antes da seleção, a menor duração do catálogo.
  const requiredDuration = durationMinutes && durationMinutes > 0
    ? durationMinutes
    : Math.min(...activeServices.map((service) => Math.max(1, Number(service.duration_minutes) || 30)));
  const slots = generateBusinessSlots(org, requiredDuration, 30);
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const hasAvailableSlot = activeBarbers.some((barber) => slots.some((time) => {
    if (dateStr === todayKey && timeToMinutes(time) <= currentMinutes) return false;
    if (!isBookableBusinessDateTime(time, requiredDuration, dateStr, org)) return false;
    return !isPublicTimeSlotOccupied(time, requiredDuration, barber.id, dateStr, appointments, undefined, recurringSchedules, services);
  }));

  return hasAvailableSlot ? 'available' : 'unavailable';
};
