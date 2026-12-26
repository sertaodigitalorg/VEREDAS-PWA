# Copilot — bootstrap

Read and apply [AGENTS.md](../AGENTS.md) before work. Follow its SDKA routing, local scope and review requirements.

## Fluxo comunitário

- Crie mudanças em uma branch de trabalho e abra o PR para `community`.
- Promova somente `community` para `integration` e `integration` para `main`.
- Não envie mudanças de trabalho diretamente para `integration` ou `main`.
- Trate `community`, `integration` e `main` como branches permanentes e protegidas.

## Rastreabilidade

As issues de trabalho e de publicação do VEREDAS-PWA ficam centralizadas no repositório
[`sertaodigitalorg/VEREDAS`](https://github.com/sertaodigitalorg/VEREDAS/issues),
conforme a governança do workspace.

- PR para `community`: inclua uma linha `Issues: sertaodigitalorg/VEREDAS#12`.
  Mais de uma issue pode ser informada, separada por vírgula.
- PR para `integration` ou `main`: inclua uma linha
  `Publicação: sertaodigitalorg/VEREDAS#47`. A issue deve ter título iniciado por
  `Publicação:` e deve ser reutilizada nas duas promoções da candidata.
- Registre na descrição os testes realmente executados e as limitações conhecidas.

Consulte [Governança de contribuições](../docs/governanca-contribuicoes.md).

## Definition of Done e gate local (#83)

Aplique a política [VEREDAS#83](https://github.com/sertaodigitalorg/VEREDAS/issues/83); o caminho canônico no Workspace é `docs/definition-of-done-gate-local.md`. Para entregas em desenvolvimento, use branch `<tipo>/issue-<numero>-<descricao>` e PR com título `#<numero> - [Componente] <título real da issue central>` e corpo `Issues: sertaodigitalorg/VEREDAS#<numero>` mais `Refs sertaodigitalorg/VEREDAS#<numero>`.

Registre testes unitários e funcionais locais, cenários positivos/negativos e verificações por impacto, com SHA, ambiente, comandos, resultados e evidências sanitizadas. Falha, skip ou não execução não é PASS. Documentação pura exige `N/A` justificado e validação documental. Atualize documentação/manuais/ADRs/notas/conhecimento, com links, versões ou N/A, e registre PENDING_SYNC quando a fonte MASTER não puder ser confirmada.

Preserve as regras de promoção #45. Gate, CI, revisão, homologação e publicação são etapas distintas; HTTPS é validado pós-publicação, sem exigir deploy antes do próprio gate local.
