# AgendAI para iPhone

## Abrir no Xcode

1. Instale o Xcode pela App Store.
2. Crie um projeto **App** em SwiftUI chamado `AgendAI`.
3. Adicione uma extensão **Widget Extension** chamada `AgendAIWidget`.
4. Copie `App/`, `Shared/` e `AgendAIWidget/` para os respectivos targets.
5. Em ambos os targets, ative **App Groups** e use `group.com.agendai.app`.
6. Configure um Bundle ID único, por exemplo `com.suaempresa.agendai`.

## Segurança

O protótipo usa o token da sessão no App Group para o widget consultar a API existente. Antes da App Store, substitua o campo manual por login nativo e armazene o token no Keychain; o app principal então copia somente o token de widget com expiração curta para o App Group.
