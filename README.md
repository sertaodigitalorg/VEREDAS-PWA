# VEREDAS-PWA (Angular)

Repositorio dedicado aos canais web/PWA do ecossistema VEREDAS.

- [Governança de contribuições](docs/governanca-contribuicoes.md)
- [Auditoria de dependências PWA](docs/auditoria-dependencias-pwa.md)

## Aplicacoes

- hub: entrada central dos apps PWA
- portal-aluno: experiencia publica para aluno e familia
- pwa-motorista: operacao de bordo
- pwa-monitor: supervisao operacional
- pwa-paciente: experiencia de saude e transporte sanitario

## Estrategia de contexto

Todas as apps usam a biblioteca compartilhada pwa-shell:

1. tenta contexto local do Edge em http://localhost:9080/api/v1/context
2. em falha, usa fallback web no Core em http://localhost:8000/api/v1/pwa/context/{role}

## Login do motorista

- app local: `http://localhost:4402`;
- o Core deve estar ativo em `http://localhost:8000`;
- um administrador cria a conta em `http://localhost:8000/pt_BR/admin/base-operacional/motoristas` ou um supervisor aprovado faz o cadastro na PWA Supervisor;
- o motorista entra com CPF ou nome de usuario e a senha cadastrada;
- apos entrar, a primeira etapa obrigatoria e escolher um veiculo ativo e em operacao;
- a lista mostra todos os veiculos cadastrados com sua situacao; os que estao em uso, inativos ou fora de operacao aparecem desabilitados;
- ao escolher um veiculo disponivel, o motorista o reserva e ele fica indisponivel para outros motoristas;
- nos checklists de saída e retorno, o motorista informa a quilometragem e adiciona seis fotos do veículo na ordem da tela. Na saída, ele também adiciona uma selfie obrigatória, totalizando sete fotos. O contador acompanha cada etapa;
- a imagem cadastrada pelo supervisor aparece ao lado do nome na área do motorista. Nos cadastros existentes, ela pode ser incluída pela opção **Editar**;
- cada foto pode ter ate 8 MB; os arquivos sao enviados ao Core e guardados em armazenamento privado;
- ao adicionar cada foto, a PWA registra a data e hora do dispositivo e solicita a posição ao navegador. Quando disponível, guarda latitude, longitude e precisão em metros. A tela mostra o horário e o estado da localização por foto;
- quando o GPS ou a permissão estiver indisponível, o motorista pode enviar o checklist com a indicação **Localização indisponível**. A consulta é feita ao adicionar a foto e requer um contexto seguro, como HTTPS ou localhost;
- depois de concluir o checklist de saida, o link **Acessar hub de modulos** abre a central PWA em `http://localhost:4400` em uma nova aba;
- antes do checklist de saida, o motorista pode trocar ou cancelar a escolha; apos concluir o checklist de retorno, o veiculo e liberado automaticamente e deve escolher novamente para o proximo uso;
- o login exige conexao com o Core. O modo offline sera implementado em uma etapa posterior.
- em outro host ou dominio, configure `MOTORISTA_PWA_ORIGIN` no Core para a origem exata do PWA.

## Cadastro de supervisores e motoristas

- PWA Supervisor: `http://localhost:4403`;
- o acesso e liberado apos a aprovacao da solicitacao pela central ou a criacao direta pelo Admin;
- depois de entrar, o supervisor encontra as abas **Motoristas** e **Veículos**;
- **Cadastrar motorista** e **Cadastrar veículo** abrem os formulários em uma janela. Após salvar, a janela fecha e a lista é atualizada. Se houver erro, o formulário continua aberto;
- no formulário de motorista, **Foto de perfil** aceita uma imagem JPG, PNG ou WebP de até 2 MB. Em um celular compatível, o campo pode abrir a câmera frontal;
- na aba **Motoristas**, **Editar** permite corrigir os dados do cadastro e, opcionalmente, definir uma nova senha. Deixar o campo em branco mantém a senha atual. Salvar uma nova senha encerra as sessões do motorista;
- na aba **Motoristas**, o checklist mais recente de cada motorista mostra a placa e o horário da saída registrada. O retorno aparece como pendente até ser salvo, quando passa a mostrar **Checklist de retorno OK**. A lista é atualizada a cada 30 segundos;
- clique no nome do motorista para abrir o histórico de checklists, do mais recente ao mais antigo, com o total de retiradas, veículo, data, hora e quilometragem da saída e do retorno. Em **Ver fotos**, selecione uma imagem da saída ou do retorno para abrir a evidência, incluindo a selfie da saída quando disponível;
- a aba inicial **Monitoramento** mostra motoristas online, veículos cadastrados e retornos pendentes. A lista pode ser filtrada por presença ou retorno pendente. Clique no motorista para abrir o histórico e as fotos de checklist;
- o botão **GPS** em **Monitoramento** e **Motoristas** mostra a última posição compartilhada, o horário, a precisão e a direção do movimento quando informada pelo celular. O GPS é solicitado após registrar a saída, com aviso no checklist. O motorista pode pausar o envio. Use HTTPS e vincule veículo e supervisor ao mesmo operador. O painel consulta a posição a cada 15 segundos e sinaliza quando ela está desatualizada;
- **Alertas de GPS** informa uma pausa do motorista ou uma posição sem atualização há mais de 90 segundos aos supervisores do mesmo operador. Ao pausar, o app do motorista exibe como reativar e toca um aviso breve a cada 30 segundos enquanto a tela estiver aberta e o navegador permitir áudio. O motorista pode silenciar o lembrete;
- a indicação de cadastro fica verde para **Ativo** e vermelha para os demais estados. **Online** e **Offline** mostram a atividade da sessão, atualizada a cada 30 segundos. A presença expira após dois minutos sem atividade;
- os motoristas acessam o app em `http://localhost:4402`;
- configure `SUPERVISOR_PWA_ORIGIN` no Core para a origem exata da PWA Supervisor em outros ambientes.

## Identidade visual das telas de login

Os logins de motorista e supervisor exibem **Secretaria Municipal de Saúde** como título e a logo à direita em um cabeçalho compacto. No Core, **Admin → Módulos → Logo do motorista** e **Logo do supervisor** permitem configurar cada imagem separadamente. O upload aceita PNG, JPEG ou WebP de até 2 MB e até 4096 × 4096 pixels. A marca da Prefeitura de Marizópolis, PB, é a imagem padrão enquanto a logo personalizada estiver indisponível.

## Rodar em desenvolvimento

- npm install
- ng serve hub --port 4400
- ng serve portal-aluno --port 4401
- ng serve pwa-motorista --port 4402
- ng serve pwa-monitor --port 4403
- ng serve pwa-paciente --port 4404

## Rodar em Docker

- make up-all
- make down-all
- make status
- make logs

## Publicacao

Cada app e independente e pode ser publicada separadamente.

## Área do Gestor

O **Portal do Gestor** roda na porta `4405` e aceita contas de perfil **Gestor**. O **Portal do Supervisor** roda na porta `4403` e aceita contas de perfil **Supervisor**. O gestor mantém as abas operacionais e usa **Gestão de acessos** para aprovar ou recusar solicitações de supervisor e revogar acessos. Na aba **Motoristas**, aprova cadastros pendentes ou revoga acessos. O supervisor pode enviar o cadastro do motorista para análise.

A remoção desativa a conta e invalida sessões, preservando o histórico. Para remover um motorista com veículo em uso, registre a devolução primeiro. As regras também são verificadas na API.

O administrador pode selecionar o perfil **Gestor** na conta de um supervisor que já esteja vinculado ao operador, para manter o acesso ao GPS da frota desse operador. Também pode criar uma conta de gestão pelo comando interativo `php bin/console app:add-user --manager` no Core.

Em implantação remota, configure origens HTTPS distintas em `MANAGER_PWA_ORIGIN` e `SUPERVISOR_PWA_ORIGIN` no Core.

## Publicação sob a mesma origem

Em ambientes HTTPS que publicam os canais sob prefixos da origem do Core, construa cada imagem com o `BASE_HREF` correspondente. Por exemplo:

```bash
docker build --build-arg APP_NAME=portal-aluno --build-arg BASE_HREF=/canais/aluno/ .
docker build --build-arg APP_NAME=pwa-motorista --build-arg BASE_HREF=/canais/motorista/ .
docker build --build-arg APP_NAME=pwa-monitor --build-arg BASE_HREF=/canais/supervisor/ .
docker build --build-arg APP_NAME=pwa-monitor --build-arg PORTAL_ROLE=manager --build-arg BASE_HREF=/canais/gestor/ .
```

Fora das portas locais documentadas, os clientes usam a origem atual para a API do Core. O proxy deve remover somente o prefixo `/canais/<canal>/` ao encaminhar para o Nginx da respectiva imagem. Configure os destinos públicos do Hub com esses caminhos e mantenha as origens de autenticação do Core iguais à origem HTTPS, sem incluir o caminho.

## Instalação pelo navegador

O Hub e os apps Aluno, Motorista, Supervisor e Paciente têm identidades de instalação próprias, com a marca VEREDAS e abertura em janela independente. Em computador e Android, use a opção **Instalar app** do navegador quando disponível. No iPhone e no iPad, abra no Safari e selecione **Compartilhar → Adicionar à Tela de Início**. Ative **Abrir como App da Web** nas versões que exibem essa opção.

O ambiente publicado deve servir cada app e sua API por HTTPS, com as origens autorizadas configuradas no Core. A instalação mantém as mesmas exigências de autenticação e conectividade do acesso pelo navegador.
