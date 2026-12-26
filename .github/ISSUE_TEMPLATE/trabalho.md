---
name: Trabalho de desenvolvimento
about: Propor uma mudança rastreável no VEREDAS-PWA
title: ''
labels: ''
assignees: ''
---

## Contexto

<!-- Descreva o comportamento atual e o resultado esperado. Pesquise duplicidades. -->

## Escopo e impacto

<!-- Delimite o escopo, dependências e impacto em Core, PWA, Edge e Workspace. -->

## Branch e rastreabilidade

Branch sugerida: `<tipo>/issue-<numero>-<descricao>`

Política: [VEREDAS#83](https://github.com/sertaodigitalorg/VEREDAS/issues/83)

Caminho canônico no Workspace: `docs/definition-of-done-gate-local.md`

## Definition of Done e gate local

- [ ] Implementar em branch de trabalho e abrir PR para `community` com `Issues:` e `Refs`.
- [ ] Executar testes unitários e funcionais locais no SHA exato e cenários positivos/negativos.
- [ ] Registrar ambiente, comandos, resultados, limitações e evidências sanitizadas.
- [ ] Não tratar falha, skip ou teste não executado como PASS.
- [ ] Avaliar regressão, integração, segurança, migração, build, offline e hardware conforme impacto.
- [ ] Para documentação pura, executar validação documental e justificar N/A.
- [ ] Atualizar documentação, manuais, ADRs, notas e conhecimento com links/versões ou N/A.
- [ ] Registrar PENDING_SYNC se Acervo, GPT_SOURCE ou Source Pack não puderem ser confirmados.
- [ ] Após o gate local, encaminhar review/CI/homologação; não autorizar merge ou deploy automaticamente.
- [ ] Criar/reutilizar issue de publicação conforme #45 e validar HTTPS somente pós-publicação.
