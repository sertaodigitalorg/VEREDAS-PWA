# VEREDAS-PWA (Angular)

Repositorio dedicado aos canais web/PWA do ecossistema VEREDAS.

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
- um administrador cria a conta em `http://localhost:8000/pt_BR/admin/base-operacional/motoristas`, preenchendo nome de usuario e senha;
- o motorista entra com CPF ou nome de usuario e a senha cadastrada;
- apos entrar, a primeira etapa obrigatoria e escolher um veiculo ativo e em operacao;
- a lista mostra todos os veiculos cadastrados com sua situacao; os que estao em uso, inativos ou fora de operacao aparecem desabilitados;
- ao escolher um veiculo disponivel, o motorista o reserva e ele fica indisponivel para outros motoristas;
- antes de iniciar o servico e ao retornar, o motorista informa a quilometragem e envia fotos obrigatorias do porta-malas, capo, laterais direita e esquerda, frente e odometro;
- cada foto pode ter ate 8 MB; os arquivos sao enviados ao Core e guardados em armazenamento privado;
- depois de concluir o checklist de saida, o link **Acessar hub de modulos** abre a central PWA em `http://localhost:4400` em uma nova aba;
- antes do checklist de saida, o motorista pode trocar ou cancelar a escolha; apos concluir o checklist de retorno, o veiculo e liberado automaticamente e deve escolher novamente para o proximo uso;
- o login exige conexao com o Core. O modo offline sera implementado em uma etapa posterior.
- em outro host ou dominio, configure `MOTORISTA_PWA_ORIGIN` no Core para a origem exata do PWA.

## Cadastro de supervisores e motoristas

- PWA Supervisor: `http://localhost:4403`;
- o acesso e liberado apos a aprovacao da solicitacao pela central ou a criacao direta pelo Admin;
- depois de entrar com usuario e senha, o supervisor encontra as abas de motoristas e veiculos ativos;
- na aba Motoristas, tambem pode criar contas e consultar a lista atualizada;
- o status online dos motoristas e atualizado a cada 30 segundos; o motorista e considerado online enquanto sinalizar atividade nos ultimos 2 minutos;
- os motoristas acessam o app em `http://localhost:4402`;
- configure `SUPERVISOR_PWA_ORIGIN` no Core para a origem exata da PWA Supervisor em outros ambientes.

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