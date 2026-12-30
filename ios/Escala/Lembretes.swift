import Foundation
import UserNotifications

enum Lembretes {
    private static let defaultsKey = "escala.widgetData"
    private static let permKey = "escala.notifAuthorized"

    static func salvarDados(_ json: String) {
        UserDefaults.standard.set(json, forKey: defaultsKey)
    }

    static func atualizarCachePermissao(completion: @escaping (Bool) -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let autorizado = settings.authorizationStatus == .authorized
                || settings.authorizationStatus == .provisional
                || settings.authorizationStatus == .ephemeral
            UserDefaults.standard.set(autorizado, forKey: permKey)
            DispatchQueue.main.async {
                completion(autorizado)
            }
        }
    }

    static func temPermissaoCache() -> Bool {
        return UserDefaults.standard.bool(forKey: permKey)
    }

    static func pedirPermissao(completion: @escaping (Bool) -> Void) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            UserDefaults.standard.set(granted, forKey: permKey)
            DispatchQueue.main.async {
                completion(granted)
            }
        }
    }

    static func mostrarTeste(titulo: String, texto: String) {
        let content = UNMutableNotificationContent()
        content.title = titulo.isEmpty ? "Escala" : titulo
        content.body = texto.isEmpty ? "Os lembretes estão funcionando." : texto
        content.sound = .default

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 1, repeats: false)
        let req = UNNotificationRequest(identifier: "escala.teste.\(UUID().uuidString)", content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(req)
    }
}
