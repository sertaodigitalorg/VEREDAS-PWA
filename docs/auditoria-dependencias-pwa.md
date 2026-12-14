# Auditoria de dependências PWA

Issue: [VEREDAS #8](https://github.com/sertaodigitalorg/VEREDAS/issues/8). Situação: proposta para revisão; não autoriza merge ou publicação.

## Escopo e método

Auditoria em 14/12/2026 com Node 20.20.2 e npm 10.8.2, comparando o lockfile de `community` (`f82a22736396f8311d212da72e6681e15e979d2d`) com o lockfile desta proposta. Foram executados `npm audit --json` e `npm audit --omit=dev --json`; os números são pacotes sinalizados pelo npm, não a quantidade de vulnerabilidades únicas. A base consultada pode mudar ao longo do tempo.

O recorte `--omit=dev` separa as dependências classificadas como não-dev no grafo npm: não demonstra o conteúdo efetivamente entregue pelo bundler, nem a ausência de riscos no processo de build ou na aplicação. A classificação e a ausência de achados não substituem análise de explorabilidade.

| Recorte | Antes | Proposta |
| --- | --- | --- |
| Grafo completo | 53: 2 baixas, 21 moderadas, 26 altas, 4 críticas | 19: 18 moderadas, 1 alta, 0 críticas |
| `--omit=dev` | 6: 2 moderadas, 4 altas | 0 |

O manifesto eleva os mínimos Angular runtime e compiler-cli para `^20.3.36` e build/CLI para `^20.3.43`. O lockfile foi resolvido novamente sem `--force` ou `--legacy-peer-deps`. `npm audit fix --package-lock-only` não eliminou os 19 achados restantes; algumas sugestões do npm envolvem downgrade maior incompatível e outras não oferecem correção. Não foi aplicado `npm audit fix --force`.

## Resultado por pacote

Os seguintes pacotes sinalizados na baseline não aparecem na auditoria completa da proposta. A severidade entre parênteses é a da baseline:

- **Crítica:** `cross-spawn`, `piscina`, `proxy-addr`.
- **Alta:** `@angular/common`, `@angular/compiler`, `@angular/core`, `@angular/router`, `@modelcontextprotocol/sdk`, `body-parser`, `brace-expansion`, `browserslist`, `engine.io`, `fast-uri`, `follow-redirects`, `hono`, `immutable`, `ip-address`, `nanoid`, `postcss`, `socket.io-adapter`, `socket.io-parser`, `source-map-js`, `undici`, `vite`, `ws`, `zod`.
- **Moderada:** `@angular/compiler-cli`, `@angular/forms`, `@angular/platform-browser`, `@hono/node-server`, `baseline-browser-mapping`, `qs`.
- **Baixa:** `@babel/core`, `esbuild`.

Os 19 pacotes abaixo permanecem sinalizados no grafo completo, mas não no recorte `--omit=dev`. A coluna de causa identifica os advisories diretos ou dependências vulneráveis que propagam o alerta. Para os códigos GHSA, consulte `https://github.com/advisories/<código>`.

| Pacote | Severidade atual | Causa |
| --- | --- | --- |
| `@angular/build` | moderada | `beasties`, `karma` |
| `@angular/cli` | moderada | `pacote` |
| `@sigstore/tuf` | moderada | `tuf-js` |
| `@tufjs/models` | moderada | `minimatch` |
| `beasties` | moderada | `css-select`, `css-what` |
| `css-select` | moderada | `css-what` |
| `css-what` | moderada | GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff |
| `glob` | moderada | GHSA-qxr8-q827-836c, GHSA-c6wh-w8c3-cv3g, `minimatch` |
| `ignore-walk` | moderada | `minimatch` |
| `karma` | moderada | `glob`, `rimraf` |
| `karma-jasmine` | moderada | `karma` |
| `karma-jasmine-html-reporter` | moderada | `karma`, `karma-jasmine` |
| `minimatch` | moderada | GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 |
| `npm-packlist` | moderada | `ignore-walk` |
| `pacote` | moderada | `npm-packlist`, `sigstore` |
| `rimraf` | moderada | `glob` |
| `sigstore` | moderada | `@sigstore/tuf` |
| `tar` | alta | advisories listados abaixo; era crítico na baseline |
| `tuf-js` | moderada | `@tufjs/models` |

Advisories de `tar` na proposta: GHSA-25mm-r35j-6hgm, GHSA-mhqm-9wj8-w7r4, GHSA-jmj2-9c5q-vw73, GHSA-hqgx-p3r3-2cfg, GHSA-gvrf-jx37-rjv5, GHSA-6wwr-g865-f46r, GHSA-4pf9-5fpx-xmr6, GHSA-3wwj-8j6r-q339, GHSA-98v3-7xjr-fg83, GHSA-wpwg-r92p-fjjh, GHSA-rgjp-p5j7-w36x, GHSA-qv2w-fc3h-pm27, GHSA-p96f-8xj2-g85p, GHSA-mpg7-vg3p-wc3m, GHSA-ffhw-4r4q-5cwv, GHSA-7c32-79xj-j3jp, GHSA-72fp-85cc-g945, GHSA-xm6h-2993-3ch9, GHSA-9hmx-4f52-v64x, GHSA-9239-v992-p74f, GHSA-5qxq-cgm8-6j7r e GHSA-343g-5v7x-x325.

**Acompanhamento:** revisar o risco de `tar` e a exposição das ferramentas de build, monitorar correções compatíveis de Angular, Karma e transitivas e repetir a auditoria antes da publicação. O risco residual não foi aceito automaticamente.

## Verificação e limitações

- `npm ci --ignore-scripts --no-audit --no-fund` em contêiner descartável, seguido de `ng build <app> --configuration production`: passaram na baseline e na proposta para `hub`, `portal-aluno`, `pwa-motorista`, `pwa-monitor` e `pwa-paciente`. Avisos de orçamento CSS em motorista e monitor já ocorriam na baseline.
- `ng test pwa-shell --watch=false --browsers=ChromeHeadless`: passou na proposta (1 teste). Chromium foi executado sem sandbox apenas no contêiner descartável, como root; esse teste não substitui testes funcionais.
- A instalação usada na validação desabilitou scripts; portanto, **não** valida a execução exata do Dockerfile de publicação, que usa `npm ci` sem `--ignore-scripts`.
- Não houve testes funcionais em dispositivos reais, homologação, merge ou deploy. A revisão arquitetural e os gates citados na issue continuam aplicáveis.
- Não houve alteração intencional de contratos Core/Edge. A atualização de dependências exige revisão e testes de integração apropriados antes da publicação.

## SBOM e reprodução

O [SBOM CycloneDX 1.5](sbom-dependencias-pwa.cdx.json) foi gerado com `npm sbom --sbom-format cyclonedx --package-lock-only` sobre o lockfile proposto e contém 693 componentes.

- SHA-256 do `package-lock.json` versionado (LF): `7feb5e1192dbff5f211a09a3487f548bf1823e1bec1fca2192ced5fb36887447`. A cópia auditada em Windows tinha CRLF e hash `3f1b4ff761054b3a7608308dd2528b6c8202639939d3e77b741638d7d799aa45`; a normalização Git altera os bytes, não o conteúdo JSON.
- SHA-256 do SBOM versionado (LF): `e1a46fd2291f8d70e04677086230ae62cedded7e469c591d0bfc723c7b5e02ca`. Conversões de fim de linha no checkout também alteram os hashes.
- Repetir com `npm audit --json`, `npm audit --omit=dev --json` e `npm sbom --sbom-format cyclonedx --package-lock-only`; os resultados dependem do estado do registro no momento da consulta.
