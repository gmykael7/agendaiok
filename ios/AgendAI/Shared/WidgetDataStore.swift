import Foundation

struct AgendAIAppointment: Decodable, Identifiable {
    let id: String
    let clientName: String
    let date: String
    let startTime: String
    let status: String

    enum CodingKeys: String, CodingKey {
        case id, date, status
        case clientName = "client_name"
        case startTime = "start_time"
    }
}

struct SyncResponse: Decodable {
    let appointments: [AgendAIAppointment]
}

enum WidgetDataStore {
    static func nextAppointment() async throws -> AgendAIAppointment? {
        guard let defaults = UserDefaults(suiteName: WidgetConfiguration.appGroupIdentifier),
              let token = defaults.string(forKey: WidgetConfiguration.authTokenKey),
              let email = defaults.string(forKey: WidgetConfiguration.accountEmailKey),
              !token.isEmpty,
              !email.isEmpty else {
            return nil
        }

        var components = URLComponents(url: WidgetConfiguration.apiBaseURL.appendingPathComponent("api/sync"), resolvingAgainstBaseURL: false)!
        components.queryItems = [URLQueryItem(name: "email", value: email)]
        var request = URLRequest(url: components.url!)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.timeoutInterval = 5

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let httpResponse = response as? HTTPURLResponse, httpResponse.statusCode == 200 else {
            throw URLError(.badServerResponse)
        }

        let payload = try JSONDecoder().decode(SyncResponse.self, from: data)
        let today = Self.localDateKey()
        return payload.appointments
            .filter { $0.status == "scheduled" && $0.date >= today }
            .sorted {
                $0.date == $1.date
                    ? $0.startTime < $1.startTime
                    : $0.date < $1.date
            }
            .first
    }

    private static func localDateKey() -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: Date())
    }
}
