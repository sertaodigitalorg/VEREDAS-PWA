# Governança de contribuições do VEREDAS-PWA

O VEREDAS-PWA adota o fluxo comunitário do workspace VEREDAS:

```text
branch de trabalho -> community -> integration -> main
```

| Destino | Origem permitida | Finalidade |
| --- | --- | --- |
| `community` | branch de trabalho ou fork | Receber e revisar contribuições vinculadas a issues do VEREDAS |
| `integration` | `community` do próprio repositório | Formar e validar uma candidata integrada |
| `main` | `integration` do próprio repositório | Publicar a revisão técnica oficial do VEREDAS-PWA |

As três branches são permanentes. Seus rulesets bloqueiam exclusão, force push e
alteração sem Pull Request. `community` e `integration` exigem ao menos uma
aprovação. A promoção para `integration` exige uma aprovação dos Guardiões
Digitais do VEREDAS; `main` exige duas.

## Branches de trabalho

Use o padrão `<tipo>/issue-<numero>-<descricao>`, em minúsculas, sem acentos,
por exemplo: `feat/issue-42-sincronizacao-segura`,
`fix/issue-18-retry-outbox` ou `docs/issue-25-operacao-offline`.

Branches de trabalho não são ambientes nem referências de publicação. Depois do
merge, podem ser removidas; `community`, `integration` e `main` não podem.

## Issues e PRs

O backlog permanece centralizado no
[`sertaodigitalorg/VEREDAS`](https://github.com/sertaodigitalorg/VEREDAS/issues).
Um PR para `community` deve conter uma linha como:

```text
Issues: sertaodigitalorg/VEREDAS#12, sertaodigitalorg/VEREDAS#34
```

Para promover uma candidata, crie no VEREDAS uma issue cujo título comece por
`Publicação:`. Use a mesma issue nos PRs `community -> integration` e
`integration -> main`:

```text
Publicação: sertaodigitalorg/VEREDAS#47
```

O PR deve informar os testes executados, seus resultados e as limitações. A
promoção não autoriza merge, deploy ou migração destrutiva fora das aprovações já
definidas no projeto.
Na promoção para `main`, o workflow confirma que a issue `Publicação:` é a mesma
do PR `community -> integration` cujo merge commit corresponde ao SHA promovido.

## Automação e configuração

O workflow `governanca-promocoes.yml` valida a origem das promoções, a autoria por
membro ativo dos Guardiões e as referências às issues centrais. Antes da primeira
promoção, um administrador deve configurar no repositório o segredo de Actions
`VEREDAS_TEAM_READ_TOKEN` com permissão mínima de leitura da associação ao time.

Como os checks são associados ao commit, o workflow valida em conjunto todos os
PRs abertos que compartilham o mesmo SHA. Uma execução de outro PR não pode
aprovar o contexto se qualquer PR aberto com esse SHA violar a política. O
fechamento de um PR também revalida os PRs restantes.

O workflow usa `pull_request_target`, mas nunca executa código da contribuição.
O checkout é fixado no `base.sha` da branch protegida e não persiste credenciais.
As execuções são serializadas por repositório e SHA.

Como o repositório é público, uma política de execução do GitHub Actions deve
autorizar `pull_request_target` exclusivamente para
`.github/workflows/governanca-promocoes.yml`. Sem essa política, o GitHub encerra
o workflow com `startup_failure` antes de criar os checks obrigatórios.

Os checks devem ser confirmados no GitHub Actions antes de serem exigidos nos
rulesets de cada branch. Durante a adoção, confira manualmente a origem da
promoção e as referências às issues nas branches em que o workflow ainda não
estiver presente.

## Impacto nos demais repositórios

Mudanças no VEREDAS-PWA entram no workspace principal por um PR separado que
atualiza o commit fixado do submódulo. Para alterações de contratos, interfaces
ou comportamento funcional, execute o Cross-Layer Impact Check e sincronize
as fontes autorizadas aplicáveis.

## Definition of Done e gate local (#83)

A política [VEREDAS#83](https://github.com/sertaodigitalorg/VEREDAS/issues/83),
no caminho canônico `docs/definition-of-done-gate-local.md` do Workspace, vale
para novas issues e entregas ainda em desenvolvimento, sem reabrir
automaticamente entregas encerradas.

Antes de encaminhar homologação, execute o gate local. Alterações de software
exigem testes unitários e funcionais locais no SHA exato, além de regressão,
integração, segurança, migração, build, offline e hardware conforme impacto.
Registre ambiente, comandos, resultados e evidências sanitizadas; valide cenários
positivos e negativos. Falha, skip ou não execução não é PASS. Entrega somente
documental usa N/A justificado e exige validação documental.

Atualize documentação técnica/funcional, manuais, ADRs, notas e conhecimento
conforme impacto, com links e versões ou N/A por classe. Registre PENDING_SYNC
se Acervo, GPT_SOURCE ou Source Pack não puderem ser confirmados. PR de trabalho
parte de `community`, usa `<tipo>/issue-<numero>-<descricao>`, identifica a
issue no título e traz `Issues: sertaodigitalorg/VEREDAS#<numero>` e
`Refs sertaodigitalorg/VEREDAS#<numero>`.

Gate local, CI, revisão e homologação são aprovações separadas. O gate não exige
deploy prévio nem valida HTTPS antes da publicação; essa validação ocorre
pós-publicação. A regra #45 de reutilizar a issue `Publicação:` nas promoções
permanece.
