# MEU DINHEIRO 💰

Uma carteira pessoal em português. A página abre com saldo zerado. Cada entrada ou gasto atualiza o painel, o histórico e o objetivo. Pode começar a usar antes de conectar a nuvem.

## 1. Preparar a sincronização gratuita (uma vez)

1. Entre em [Firebase Console](https://console.firebase.google.com/), crie um projeto no plano **Spark** e dispense o Analytics. O app usa Authentication e Realtime Database dentro das cotas gratuitas. Consulte [os limites atuais](https://firebase.google.com/pricing).
2. Abra **Build → Authentication → Get started → Sign-in method** e ative **Email/Password** (e-mail e senha). Em **Users → Add user**, crie seu único acesso pessoal com e-mail e senha. Copie o **User UID** desse usuário.
3. Em **Build → Realtime Database → Create database**, escolha uma região e o modo bloqueado. Copie a **URL HTTPS** exibida no banco (termina em firebaseio.com ou firebasedatabase.app).
4. Abra o arquivo **database.rules.json** em um editor de texto, substitua as duas ocorrências de **COLE_O_UID_AQUI** pelo UID copiado e cole o conteúdo inteiro na aba **Rules** do banco. Clique em **Publish**. Essas regras dão acesso exclusivamente ao seu usuário. Use um projeto dedicado, pois a publicação substitui as regras desse banco.
5. Na engrenagem do projeto, abra **Project settings → General → Your apps** e registre um app **Web** pelo símbolo **</>**. Dê o nome Meu Dinheiro. Copie **apiKey** do trecho de configuração.
6. Abra **config.js** e preencha as três strings entre aspas: **apiKey**, **databaseURL** e **ownerUID**. Esses campos identificam o projeto público. Sua senha e os backups financeiros devem ficar fora do repositório. A proteção dos dados depende das regras do passo 4.
7. Se aplicar restrições de origem à chave no Google Cloud, autorize o endereço do seu GitHub Pages e, para testes, localhost. O app usa Identity Toolkit e Secure Token para autenticação.

## 2. Publicar no GitHub Pages

1. Extraia o ZIP. Em [github.com/new](https://github.com/new), crie um repositório **público** chamado **meu-dinheiro**.
2. Em **Add file → Upload files**, envie o conteúdo da pasta extraída, incluindo a pasta **icons** e o **config.js** preenchido. O **index.html** deve aparecer na raiz, ao lado do README. Confirme em **Commit changes**.
3. Abra **Settings → Pages → Build and deployment**. Em **Source**, escolha **Deploy from a branch**. Selecione **main**, pasta **/(root)** e clique em **Save**.
4. Quando a publicação terminar, use **Visit site**. O endereço costuma ser https://SEU-USUARIO.github.io/meu-dinheiro/. Guarde esse endereço para abrir nos dois aparelhos.
5. Em cada aparelho, abra **Ajustes → Conectar minha carteira** e entre com o mesmo acesso do passo 1. O indicador muda para **Sincronizado** depois da leitura inicial e do envio das alterações pendentes. Os registros locais que você já tiver feito também serão enviados. Use aparelhos pessoais, pois a sessão e o histórico ficam salvos no navegador.

[Documentação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [API do banco](https://firebase.google.com/docs/reference/rest/database) · [Autenticação](https://firebase.google.com/docs/reference/rest/auth)

## 3. Instalar no iPhone 11

No Safari, abra o endereço publicado, toque em **Compartilhar → Adicionar à Tela de Início → Adicionar**. Abra pelo ícone ainda com internet para carregar o cache e conectar a carteira nessa instalação. Nas próximas aberturas, você pode registrar entradas e gastos offline. Quando a internet voltar, mantenha ou reabra o app para enviar os registros.

## 4. Usar sua carteira

- Toque em **Adicionar dinheiro** ou **Registrar gasto**. O campo de valor usa centavos: digite **3200** para obter **R$ 32,00**. Preencha a descrição, confira a data e salve.
- Em **Histórico**, use os filtros ou toque nos três pontos de um registro para editar ou excluir. As duas operações pedem confirmação.
- Em **Meu objetivo**, informe o nome e o valor desejado. O valor guardado acompanha o saldo disponível, entre zero e a meta. O saldo inclui todos os registros, e os cartões mensais usam o mês da data informada no aparelho.
- Em **Ajustes → Exportar arquivo JSON**, salve uma cópia privada. **Restaurar arquivo JSON** reúne os registros, atualiza identificadores já existentes e preserva os demais. Restaurar duas vezes o mesmo arquivo mantém os mesmos lançamentos. O backup contém seus dados financeiros em texto legível e não inclui seu acesso.
- Edições em aparelhos diferentes são conciliadas por registro. Para duas alterações do mesmo registro, vence a versão com o maior marcador de tempo, com desempate por identificador. Deixe a hora automática ativada nos aparelhos. Exclusões também são sincronizadas.
- A sincronização usa uma conexão contínua enquanto o app está aberto. Offline, alterações ficam numa fila persistente e o envio é retomado automaticamente. Limpar os dados do navegador antes da sincronização pode apagar alterações locais. O histórico de alterações ocupa parte da cota do banco.

## Gemini opcional

Em **Ajustes → Configurar chave do Gemini**, informe uma chave criada no Google AI Studio. A chave é testada e fica apenas no armazenamento local daquele navegador. Ela não entra no Firebase nem no backup. Configure separadamente no celular e no computador.

Quando a chave está configurada, fotos e PDFs escolhidos em **Importar Pix** são enviados ao Gemini para extrair valor, data, descrição e identificar se o titular pagou ou recebeu. Com **Registrar automaticamente** ativado, o lançamento é salvo somente quando todos os campos são válidos e a confiança informada é de pelo menos 90%. Arquivos repetidos são detectados pelo hash SHA-256. Em casos duvidosos, o app abre a revisão manual.

O botão **Ver dicas da IA** envia ao Gemini um resumo dos lançamentos registrados e mostra três sugestões de organização. A chave e os comprovantes não são sincronizados. O uso da API segue os termos e os limites da conta Google do titular.

### Importar um comprovante Pix

Toque em **Importar Pix** e escolha uma foto, uma captura de tela ou um PDF de até 20 MB. O leitor tenta identificar o valor, a data e a descrição. Em PDFs, ele lê a primeira página e usa reconhecimento de imagem quando necessário. Escolha **Entrada** ou **Saída**, confira os campos e toque em **Salvar lançamento**. Se a leitura falhar, você pode preencher os campos manualmente. No primeiro uso de cada formato, abra o app com internet para carregar o leitor. A foto ou PDF fica no aparelho. Apenas o lançamento confirmado entra na sincronização.

## 5. Conferir em dois aparelhos

1. Com a carteira zerada nos dois, registre R$ 50,00 de entrada no iPhone e R$ 18,00 de gasto no PC. Confira o saldo de R$ 32,00 em ambos.
2. Defina uma meta de R$ 100,00. O progresso deverá mostrar 32% e R$ 68,00 restantes.
3. Desconecte um aparelho da internet, registre mais R$ 8,00 de entrada e feche o app. Reabra offline e confira R$ 40,00. Reconecte e aguarde **Sincronizado** nos dois.
4. Se aparecer **Acesso negado**, confira o UID no config.js e nas regras publicadas. Se o login falhar, confira a chave, o projeto, o provedor de e-mail/senha e o acesso criado em Authentication.

## Testar no computador antes de publicar

Com Python instalado, abra o terminal na pasta do index.html, execute `python -m http.server 8000` (no Windows também pode usar `py -m http.server 8000`) e abra http://localhost:8000/. O funcionamento offline exige HTTPS ou localhost. Abrir o HTML com duplo clique não carrega os módulos. Ao publicar uma atualização, inclusive de config.js, aumente o número da versão em **sw.js** e recarregue a página após a instalação do novo cache.

