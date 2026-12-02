import React, { useMemo, useState } from 'react';
import { CalendarCheck2, Check, RotateCcw, Scissors, ShoppingBag, UsersRound } from 'lucide-react';

const services = [
  { name: 'Corte e finalização', category: 'Cabelo', time: '40 min', price: 'R$ 55,00' },
  { name: 'Barba ou design', category: 'Cuidados', time: '30 min', price: 'R$ 35,00' },
  { name: 'Combo completo', category: 'Combos', time: '60 min', price: 'R$ 80,00' },
];
const categories = ['Todos', 'Cabelo', 'Cuidados', 'Combos'] as const;

export function LandingProductPreview() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof categories)[number]>('Todos');
  const [selected, setSelected] = useState<string[]>([]);
  const visibleServices = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('pt-BR');
    return services.filter((service) => (category === 'Todos' || service.category === category) && (!term || service.name.toLocaleLowerCase('pt-BR').includes(term)));
  }, [category, query]);
  const toggleService = (name: string) => setSelected((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name]);
  const panels = [
    { title: 'Seu cliente escolhe. Sua agenda recebe.', label: 'PÁGINA DO SEU NEGÓCIO', text: 'Um link para consultar serviços, valores e duração, escolher o profissional e reservar um horário disponível.', points: ['Busca por serviço e filtros por categoria', 'Seleção de um ou mais serviços', 'Escolha de profissional, data e horário'], kind: 'catalog' },
    { title: 'Cada profissional, no seu horário.', label: 'AGENDA DA EQUIPE', text: 'Veja os atendimentos do dia por profissional e acompanhe o status de cada reserva em um só painel.', points: ['Agenda diária por profissional', 'Cadastro de agendamentos pela equipe', 'Status e horários em uma visão organizada'], kind: 'agenda' },
    { title: 'Apresente quem faz acontecer.', label: 'PERFIS DOS PROFISSIONAIS', text: 'Dê espaço à identidade da sua equipe com foto, apresentação e especialidades visíveis na escolha do profissional.', points: ['Foto e apresentação pública', 'Especialidades em cada perfil', 'Comissões gerenciadas no painel privado'], kind: 'team' },
  ];

  return (
    <section aria-label="Conheça as telas do AgendAI" className="landing-product-preview mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      {panels.map((panel, index) => (
        <article key={panel.kind} className="grid items-center gap-8 border-b border-[var(--public-border)] py-12 lg:grid-cols-2 lg:gap-16">
          <div className={index === 1 ? 'lg:order-2' : ''}>
            <p className="text-[10px] font-black tracking-[.2em] text-[var(--public-muted)]">{panel.label}</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--public-text)] sm:text-4xl">{panel.title}</h2>
            <p className="mt-5 text-sm leading-relaxed text-[var(--public-muted)]">{panel.text}</p>
            <ul className="mt-6 space-y-3">
              {panel.points.map((point) => (
                <li key={point} className="flex gap-3 text-sm text-[var(--public-text)]">
                  <Check className="h-4 w-4 shrink-0 text-[var(--public-accent-text)]" strokeWidth={2.5} />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <figure className="min-w-0 rounded-[28px] border border-[var(--public-border)] bg-[var(--public-surface)] p-4 text-[var(--public-text)] sm:p-6">
            <figcaption className="mb-5 text-[10px] font-bold uppercase tracking-widest text-[var(--public-muted)]">Demonstração interativa · dados fictícios</figcaption>
            {panel.kind === 'catalog' && (
              <div className="mx-auto max-w-sm space-y-3">
                <div className="flex items-center gap-3">
                  <Scissors className="h-9 w-9 rounded-[10px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] p-2 text-[var(--public-text)]" strokeWidth={2} />
                  <div>
                    <h3 className="font-bold text-[var(--public-text)]">Seu estabelecimento</h3>
                    <p className="text-xs text-[var(--public-muted)]">Barbearia ou salão · agendamento online</p>
                  </div>
                </div>
                <label className="block">
                  <span className="sr-only">Buscar serviço na demonstração</span>
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Buscar serviço…"
                    className="min-h-11 w-full rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] px-3 text-sm text-[var(--public-text)] outline-none placeholder:text-[var(--public-muted)] focus:border-[var(--public-accent)]"
                  />
                </label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Filtrar serviços por categoria">
                  {categories.map((item) => (
                    <button
                      key={item}
                      type="button"
                      role="radio"
                      onClick={() => setCategory(item)}
                      aria-checked={category === item}
                      className={category === item
                        ? 'min-h-11 rounded-full bg-[var(--public-accent)] px-3.5 text-xs font-bold text-[var(--public-accent-contrast)] transition active:scale-[.97]'
                        : 'min-h-11 rounded-full border border-[var(--public-border)] bg-[var(--public-surface-muted)] px-3.5 text-xs font-semibold text-[var(--public-text)] transition hover:border-[var(--public-accent)] active:scale-[.97]'}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <div className="space-y-2.5" role="group" aria-label="Escolher um ou mais serviços" aria-live="polite">
                  {visibleServices.map((service) => {
                    const active = selected.includes(service.name);
                    return (
                      <button
                        key={service.name}
                        type="button"
                        role="checkbox"
                        onClick={() => toggleService(service.name)}
                        aria-checked={active}
                        className={active
                          ? 'w-full rounded-[12px] border border-[var(--public-accent)] bg-[var(--brand-accent-soft)] p-3.5 text-left transition active:scale-[.985]'
                          : 'w-full rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] p-3.5 text-left transition hover:border-[var(--public-accent)] active:scale-[.985]'}
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                                active
                                  ? 'border-[var(--public-accent)] bg-[var(--public-accent)] text-[var(--public-accent-contrast)]'
                                  : 'border-[var(--public-border)] bg-[var(--public-surface)] text-transparent'
                              }`}
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </span>
                            <span>
                              <span className="block text-sm font-bold text-[var(--public-text)]">{service.name}</span>
                              <span className="mt-0.5 block text-xs text-[var(--public-muted)]">{service.time}</span>
                            </span>
                          </span>
                          <span className={`text-xs font-bold ${active ? 'text-[var(--public-accent-text)]' : 'text-[var(--public-text)]'}`}>
                            {service.price}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                  {!visibleServices.length && <p className="rounded-[12px] border border-dashed border-[var(--public-border)] px-4 py-6 text-center text-sm text-[var(--public-muted)]">Nenhum serviço encontrado. Tente outro termo ou categoria.</p>}
                </div>
                <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] p-3">
                  <p className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--public-text)]" aria-live="polite">
                    <ShoppingBag className="h-4 w-4 text-[var(--public-accent-text)]" strokeWidth={2.25} />
                    {selected.length === 1 ? '1 serviço escolhido' : selected.length + ' serviços escolhidos'}
                  </p>
                  <button type="button" onClick={() => { setQuery(''); setCategory('Todos'); setSelected([]); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-xs font-bold text-[var(--public-muted)] transition hover:bg-[var(--public-surface)] hover:text-[var(--public-text)]">
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                    Limpar
                  </button>
                </div>
              </div>
            )}
            {panel.kind === 'agenda' && (
              <div>
                <div className="mb-4 flex items-center gap-2 text-sm font-bold text-[var(--public-text)]">
                  <CalendarCheck2 className="h-4 w-4 text-[var(--public-accent-text)]" strokeWidth={2.25} />
                  Agenda do dia
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {['Carlos', 'Camila', 'Diego'].map((name, i) => (
                    <div key={name} className="min-w-0">
                      <h4 className="mb-3 truncate text-xs font-bold text-[var(--public-text)]">{name}</h4>
                      {['09:00', '10:00', '11:00'].map((time, j) => {
                        const confirmed = i === j;
                        return (
                          <div
                            key={time}
                            className={confirmed
                              ? 'mb-2 min-h-20 rounded-[12px] border border-[var(--public-accent)] bg-[var(--brand-accent-soft)] p-2 text-[10px] text-[var(--public-text)]'
                              : 'mb-2 min-h-20 rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] p-2 text-[10px] text-[var(--public-text)]'}
                          >
                            <span className="block text-[var(--public-muted)]">{time}</span>
                            <strong className={`mt-2 block font-bold ${confirmed ? 'text-[var(--public-accent-text)]' : 'text-[var(--public-text)]'}`}>
                              {confirmed ? 'Confirmado' : 'Agendado'}
                            </strong>
                            <span className="text-[var(--public-muted)]">{i === 1 ? 'Escova' : 'Corte'}</span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {panel.kind === 'team' && (
              <div className="space-y-3">
                {[['Carlos Silva', 'Cortes clássicos e modernos', 'Degradê · Barba'], ['Camila Alves', 'Coloração, corte e finalização', 'Escova · Mechas']].map(([name, bio, tags]) => (
                  <div key={name} className="rounded-[12px] border border-[var(--public-border)] bg-[var(--public-surface-muted)] p-5">
                    <div className="flex items-center gap-3">
                      <UsersRound className="h-10 w-10 rounded-full border border-[var(--public-border)] bg-[var(--public-surface)] p-2 text-[var(--public-text)]" strokeWidth={2} />
                      <h4 className="font-bold text-[var(--public-text)]">{name}</h4>
                    </div>
                    <p className="mt-4 text-xs text-[var(--public-muted)]">{bio}</p>
                    <p className="mt-3 text-xs font-semibold text-[var(--public-accent-text)]">{tags}</p>
                  </div>
                ))}
              </div>
            )}
          </figure>
        </article>
      ))}
    </section>
  );
}
