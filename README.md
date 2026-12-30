# Escala (app iOS)

Versão iOS do app **Escala** (v1.4), pronta para ser compilada automaticamente pelo **GitHub Actions** em um arquivo `escala.ipa` sem precisar de Mac.

## Como gerar o IPA no GitHub

1. Crie um repositório novo no GitHub (de preferência **público**, onde o macOS runner é gratuito).
2. Envie o conteúdo desta pasta para a branch `main` (incluindo a pasta oculta `.github`).
3. Abra a aba **Actions**. O fluxo **Compilar IPA (iOS)** roda sozinho a cada envio (ou clique em **Run workflow**).
4. Quando terminar, abra a execução e baixe `escala-ipa` em **Artifacts**. Dentro do zip estará `escala.ipa`.
5. Opcional: crie uma tag `v1.4` para o arquivo também aparecer em **Releases**.

## Como instalar no iPhone (sem conta Apple Developer paga)

O `escala.ipa` gerado é **sem assinatura (unsigned)**. Para instalar no seu iPhone:
- **Sideloadly** (Windows/Mac): conecte o iPhone via cabo, arraste o `escala.ipa`, informe seu Apple ID gratuito e clique em Start.
- **AltStore**: importe o `escala.ipa` pelo próprio app.

## O que foi adaptado da versão Android

- A mesma pasta `web/` foi mantida intacta. `python3 web/build.py` gera `ios/Escala/Web/index.html`.
- `ViewController.swift` carrega a página no `WKWebView` offline e expõe `window.AndroidBridge` em JavaScript com suporte a:
  - Compartilhamento nativo (`UIActivityViewController`).
  - Salvar backup (`UIActivityViewController` para gravar em **Arquivos**).
  - Permissão e notificação de teste via `UNUserNotificationCenter`.
  - Abertura de links externos (como WhatsApp) fora do app.
  - Versão (`1.4`) e persistência do `widgetData` em `UserDefaults`.
- **Nota:** os widgets da tela inicial do Android (`ProximoWidget`, `CalendarioWidget`, `SemanaWidget`) e os alarmes em segundo plano com regras complexas não são convertidos automaticamente para WidgetKit no iOS — os dados já ficam salvos em `UserDefaults` (`escala.widgetData`) caso queira adicionar uma extensão WidgetKit no futuro.
