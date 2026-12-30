import UIKit
import WebKit

class ViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {

    private var webView: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 244/255, green: 247/255, blue: 247/255, alpha: 1.0)

        let contentController = WKUserContentController()
        contentController.add(self, name: "escalaBridge")

        let versao = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.4"
        let permInicial = Lembretes.temPermissaoCache() ? "true" : "false"

        let shimJS = """
        (function() {
          window.__escalaNotifPerm = \(permInicial);
          window.AndroidBridge = {
            widgetData: function(json) {
              window.webkit.messageHandlers.escalaBridge.postMessage({ action: 'widgetData', json: String(json || '') });
            },
            permissaoNotificacoes: function() {
              return !!window.__escalaNotifPerm;
            },
            pedirNotificacoes: function() {
              window.webkit.messageHandlers.escalaBridge.postMessage({ action: 'pedirNotificacoes' });
            },
            abrirConfigNotificacoes: function() {
              window.webkit.messageHandlers.escalaBridge.postMessage({ action: 'abrirConfigNotificacoes' });
              return true;
            },
            compartilhar: function(texto) {
              window.webkit.messageHandlers.escalaBridge.postMessage({ action: 'compartilhar', texto: String(texto || '') });
            },
            versao: function() {
              return '\(versao)';
            },
            erroWidget: function() {
              return '';
            },
            testarNotificacao: function(titulo, texto) {
              window.webkit.messageHandlers.escalaBridge.postMessage({ action: 'testarNotificacao', titulo: String(titulo || ''), texto: String(texto || '') });
            },
            saveBackup: function(nome, dados) {
              window.webkit.messageHandlers.escalaBridge.postMessage({ action: 'saveBackup', nome: String(nome || 'backup.json'), dados: String(dados || '') });
              return 'Arquivos';
            }
          };
        })();
        """

        let script = WKUserScript(source: shimJS, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        contentController.addUserScript(script)

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")

        webView = WKWebView(frame: .zero, configuration: config)
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = view.backgroundColor
        webView.scrollView.contentInsetAdjustmentBehavior = .automatic

        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])

        if let indexURL = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web") {
            webView.loadFileURL(indexURL, allowingReadAccessTo: indexURL.deletingLastPathComponent())
        } else if let fallbackURL = Bundle.main.url(forResource: "index", withExtension: "html") {
            webView.loadFileURL(fallbackURL, allowingReadAccessTo: fallbackURL.deletingLastPathComponent())
        }

        sincronizarPermissao()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        sincronizarPermissao()
    }

    private func sincronizarPermissao() {
        Lembretes.atualizarCachePermissao { [weak self] autorizado in
            let flag = autorizado ? "true" : "false"
            self?.webView.evaluateJavaScript("window.__escalaNotifPerm = \(flag); if (window.render) render();", completionHandler: nil)
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "escalaBridge",
              let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }

        switch action {
        case "widgetData":
            if let json = body["json"] as? String {
                Lembretes.salvarDados(json)
            }
        case "pedirNotificacoes":
            Lembretes.pedirPermissao { [weak self] _ in
                self?.sincronizarPermissao()
            }
        case "abrirConfigNotificacoes":
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url)
            }
        case "compartilhar":
            let texto = body["texto"] as? String ?? ""
            let activity = UIActivityViewController(activityItems: [texto], applicationActivities: nil)
            apresentarActivity(activity)
        case "testarNotificacao":
            let titulo = body["titulo"] as? String ?? "Escala"
            let texto = body["texto"] as? String ?? "Os lembretes estão funcionando."
            Lembretes.mostrarTeste(titulo: titulo, texto: texto)
        case "saveBackup":
            let nome = (body["nome"] as? String ?? "escala-backup.json")
                .replacingOccurrences(of: "[^A-Za-z0-9._-]", with: "_", options: .regularExpression)
            let dados = body["dados"] as? String ?? "{}"
            let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(nome)
            do {
                try dados.data(using: .utf8)?.write(to: tempURL, options: .atomic)
                let activity = UIActivityViewController(activityItems: [tempURL], applicationActivities: nil)
                apresentarActivity(activity)
            } catch {
                // ignora falha de escrita temporária
            }
        default:
            break
        }
    }

    private func apresentarActivity(_ vc: UIActivityViewController) {
        if let pop = vc.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
            pop.permittedArrowDirections = []
        }
        present(vc, animated: true)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.allow)
            return
        }
        if url.isFileURL || url.scheme == "about" || url.scheme == "blob" || url.scheme == "data" {
            decisionHandler(.allow)
            return
        }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }
}
