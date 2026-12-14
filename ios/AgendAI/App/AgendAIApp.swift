import SwiftUI

@main
struct AgendAIApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}

struct ContentView: View {
    @AppStorage(WidgetConfiguration.authTokenKey, store: UserDefaults(suiteName: WidgetConfiguration.appGroupIdentifier)) private var authToken = ""
    @AppStorage(WidgetConfiguration.accountEmailKey, store: UserDefaults(suiteName: WidgetConfiguration.appGroupIdentifier)) private var accountEmail = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("Conta") {
                    TextField("E-mail", text: $accountEmail)
                        .textInputAutocapitalization(.never)
                        .keyboardType(.emailAddress)
                    SecureField("Token de acesso", text: $authToken)
                }
                Section {
                    Text("Entre pelo app nativo para compartilhar a sessão com o widget.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("AgendAI")
        }
    }
}
