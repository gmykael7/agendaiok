import WidgetKit
import SwiftUI

struct AgendaEntry: TimelineEntry {
    let date: Date
    let appointment: AgendAIAppointment?
    let failed: Bool
}

struct AgendaProvider: TimelineProvider {
    func placeholder(in context: Context) -> AgendaEntry {
        AgendaEntry(date: .now, appointment: nil, failed: false)
    }

    func getSnapshot(in context: Context, completion: @escaping (AgendaEntry) -> Void) {
        completion(AgendaEntry(date: .now, appointment: nil, failed: false))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<AgendaEntry>) -> Void) {
        Task {
            do {
                let appointment = try await WidgetDataStore.nextAppointment()
                let entry = AgendaEntry(date: .now, appointment: appointment, failed: false)
                completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(15 * 60))))
            } catch {
                let entry = AgendaEntry(date: .now, appointment: nil, failed: true)
                completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(15 * 60))))
            }
        }
    }
}

struct AgendaWidgetView: View {
    let entry: AgendaEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("Próximo horário", systemImage: "calendar")
                .font(.caption.weight(.semibold))
                .foregroundStyle(.secondary)
            if let appointment = entry.appointment {
                Text(appointment.startTime)
                    .font(.system(size: 30, weight: .bold, design: .rounded))
                Text(appointment.clientName)
                    .font(.subheadline.weight(.semibold))
                    .lineLimit(1)
                Text(appointment.date)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            } else {
                Text(entry.failed ? "Atualize o app" : "Sem horários próximos")
                    .font(.headline)
                Text(entry.failed ? "Não foi possível sincronizar." : "Sua agenda está livre.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer(minLength: 0)
        }
        .containerBackground(for: .widget) { Color.indigo.opacity(0.12) }
    }
}

@main
struct AgendaWidget: Widget {
    let kind = "AgendaWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: AgendaProvider()) { entry in
            AgendaWidgetView(entry: entry)
        }
        .configurationDisplayName("Próximo horário")
        .description("Veja o próximo atendimento da sua agenda.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
