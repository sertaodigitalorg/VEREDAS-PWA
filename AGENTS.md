# AGENTS.md — VEREDAS-PWA

## Bootstrap SDKA

1. Leia README e instruções locais aplicáveis; consulte https://github.com/sertaodigitalorg/SD-Knowledge (AGENTS.md, skills/sertaodigital-core/SKILL.md, workflow de roteamento, knowledge.yaml, products.yaml, repositories.yaml e docs/SOURCE_OF_TRUTH.md).
2. Resolva a Skill veredas pelo índice. Enquanto inactive ou ausente, use contexto institucional e registre lacuna; não trate a Skill como autoridade ativa. Após ativação revisada, carregue skills/veredas/SKILL.md.
3. Drive é MASTER funcional; GitHub é MASTER técnico; GPT_SOURCE é derivado. Falha de acesso não prova inexistência. Aplique READ/WRITE/ACCESS.
4. Consulte https://github.com/sertaodigitalorg/VEREDAS/issues/2 e docs/TECHNICAL_DECISION_GOVERNANCE.md na SDKA antes de decisões técnicas.

## Escopo local

Antes de consultar ou atualizar a memória de desenvolvimento, leia [MEMORY.md](MEMORY.md). Mantenha o conteúdo de `.memory/` exclusivamente local.

PWA: Angular e aplicações por perfil. Leia README, Makefile, projetos e biblioteca pwa-shell. Preserve contratos Core/Edge; valide permissões, captura de foto/GPS, armazenamento local e conflitos offline em dispositivos reais.

## Fluxo de trabalho

- Baseline funcional: MVP municipal independente, Saúde e Educação, órgãos e instalações compartilhadas, frota, motoristas, escalas, identificação QR/NFC/RFID e sessões com evidências. Consulte o MASTER autorizado; não confunda requisitos com implementação.
- Inspecione código e testes atuais; trabalhe em branch e abra PR. Não faça merge, deploy ou migração destrutiva sem autorização. Use Makefile e comandos documentados; relate testes realmente executados e lacunas.
- Não exponha credenciais, fotos, GPS ou dados pessoais reais; use fixtures sintéticas. Identificadores físicos não são autenticação.
- Execute Cross-Layer Impact Check; sincronize fontes autorizadas ou registre Prompt Handoff/PENDING_SYNC. Preserve contratos e documente mudanças.

## Definition of Done e gate local — VEREDAS#83

Aplique a política [VEREDAS#83](https://github.com/sertaodigitalorg/VEREDAS/issues/83), cujo caminho canônico no Workspace é `docs/definition-of-done-gate-local.md`. Para toda entrega em desenvolvimento, use branch `<tipo>/issue-<numero>-<descricao>` e PR para `community` com `Issues: sertaodigitalorg/VEREDAS#<numero>` e `Refs sertaodigitalorg/VEREDAS#<numero>`.

Alterações de software exigem testes unitários e funcionais locais no SHA exato e verificações adicionais conforme impacto. Registre ambiente, comandos, resultados e evidências sanitizadas. Falha, skip ou teste não executado não é PASS. Para documentação pura, valide os documentos e justifique N/A.

Atualize documentação, manuais, ADRs, notas e conhecimento conforme impacto; registre links/versões ou N/A. Confira impacto cruzado e marque PENDING_SYNC quando Acervo, GPT_SOURCE ou Source Pack não puderem ser confirmados. CI, revisão, homologação e publicação são aprovações distintas: não faça merge ou deploy automaticamente.
