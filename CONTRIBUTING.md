# Como contribuir com o VEREDAS-PWA

Leia a [governança completa](docs/governanca-contribuicoes.md), [AGENTS.md](AGENTS.md) e o
[README](README.md) antes de alterar o projeto. Não inclua credenciais, dados pessoais ou
evidências reais.

## Fluxo

1. Parta de `community` em uma branch `<tipo>/issue-<numero>-<descricao>`.
2. Vincule uma issue central do `sertaodigitalorg/VEREDAS` e pesquise duplicidades.
3. Faça um PR para `community`; não faça merge, deploy ou migração destrutiva automaticamente.
4. Use título `#<numero> - [Componente] <título real da issue central>` e as linhas
   `Issues: sertaodigitalorg/VEREDAS#<numero>` e
   `Refs sertaodigitalorg/VEREDAS#<numero>`.

## Definition of Done e gate local

Aplique [VEREDAS#83](https://github.com/sertaodigitalorg/VEREDAS/issues/83); o caminho
canônico no Workspace é `docs/definition-of-done-gate-local.md`.

- Software: execute testes unitários e funcionais locais no SHA exato, casos positivos e
  negativos, e demais verificações conforme impacto.
- Registre ambiente, comandos, resultados, limitações e evidências sanitizadas. Falha, skip
  ou teste não executado não é PASS.
- Documentação pura: execute a validação documental e justifique N/A para testes de software.
- Atualize documentação técnica/funcional, manuais, ADRs, notas e conhecimento, com links e
  versões ou N/A por classe. Registre PENDING_SYNC quando as fontes autorizadas não puderem
  ser confirmadas.

Valide a governança localmente com `npm run docs:check` (ou o alvo `make docs-check`).
CI, revisão, homologação e publicação continuam independentes; HTTPS é validado somente
pós-publicação, conforme a regra #45.
