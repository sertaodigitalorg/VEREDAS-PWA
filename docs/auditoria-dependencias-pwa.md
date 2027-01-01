# Auditoria de dependências PWA

Issues: [VEREDAS #8](https://github.com/sertaodigitalorg/VEREDAS/issues/8) (histórica) e [VEREDAS #135](https://github.com/sertaodigitalorg/VEREDAS/issues/135) (remediação e análise de riscos residuais pós-PR #15). Situação: candidata para revisão e merge manual em `community`; não autoriza merge, promoção ou publicação.

## Escopo e método

Auditoria revalidada em **27/12/2026** em container descartável `node:22-alpine` (**Node `v22.24.0`**, **npm `10.9.9`**) sobre a baseline `origin/community` em `c2d7a3c3bfc1df56701f2f15827599ff0694c07e` (lockfile SHA-256 baseline `3f1b4ff761054b3a7608308dd2528b6c8202639939d3e77b741638d7d799aa45`). Foram executados `npm audit --json` e `npm audit --omit=dev --json` antes e depois das correções patch compatíveis, sem uso de `npm audit fix --force`, `--legacy-peer-deps` ou overrides major incompatíveis.

O recorte `--omit=dev` confirma ausência de vulnerabilidades nas dependências de produção (`0`), mas não comprova por si só ausência de risco na etapa de instalação/build; por isso, a análise abaixo também cobre runners de CI e Dockerfile multi-stage.

| Recorte | Pré-PR #15 (`9bf1b592`) | Baseline `community` (`c2d7a3c3`) | Candidata `#135` | Variação vs `community` |
| --- | ---: | ---: | ---: | ---: |
| Grafo completo | 54 (5 críticas, 31 altas, 16 moderadas, 2 baixas) | 19 (2 críticas, 5 altas, 12 moderadas) | **17 (0 críticas, 5 altas, 12 moderadas)** | **-2 críticas, -2 pacotes** |
| `--omit=dev` | 6 (4 altas, 2 moderadas) | 0 | **0** | **0** |

## Remediações patch compatíveis aplicadas (`#135`)

Sem quebrar o contrato Angular 20.3 nem aplicar overrides major:

| Pacote raiz | Versão baseline | Versão corrigida | Advisory eliminado | Cadeia e escopo do override |
| --- | --- | --- | --- | --- |
| `vite` | `7.3.7` | **`7.3.8`** (patch) | `GHSA-p4f5-76q4-ffq7` (**Crítica** — RCE em dev server exposto à rede) | `@angular/build` (`overrides["@angular/build"].vite = "7.3.8"`). Elimina as **2 sinalizações críticas** (`vite` e `@angular/build` cai para `moderate`). |
| `semver` | `7.7.2` | **`7.8.6`** (patch) | `GHSA-rfgr-cjwv-66j6` (**Moderada** — ReDoS em parsing de range) | `@angular/build` e `@angular/cli` (`"semver@7.7.2": "^7.8.6"`), preservando `semver@6.3.2` exigido por `@babel/core@^6.3.1`. |

## Mapeamento GHSA/CVE dos riscos residuais (17 pacotes / 4 raízes major-locked)

Os 17 pacotes sinalizados restantes derivam de **4 raízes transitivas** cujo fix oficial exige **mudança major** (fora do escopo patch/minor do Angular 20.3):

| Raiz transitiva | Versão instalada → Fix oficial | GHSAs oficiais (amostra/contagem) | Cadeia (`package-lock.json`) | Alcance real e condições de exploração | Mitigação, responsável e prazo de revisão |
| --- | --- | --- | --- | --- | --- |
| `tar` | `7.5.24` → `>=8.0.2` (**Major**) | **22 GHSAs** (21 High, 1 Moderate; ex.: `GHSA-mpg7-vg3p-wc3m`, `GHSA-7c32-79xj-j3jp`, `GHSA-3wwj-8j6r-q339`) | `@angular/cli → pacote (^7.4.3)` e `node-gyp (^7.5.4)` | Extração de tarballs durante `npm`/tooling de desenvolvimento; não entra no bundle final nem no runtime Nginx. Exige pacote/tarball malicioso no registro. | `npm ci` com integridade SHA-512 em lockfile versionado, builder Docker descartável sem secrets, imagem final `nginx:1.27-alpine` sem Node/npm. **Responsável:** Guardiões Digitais / `silvadiego19`. **Revisão:** antes de `main` ou até `2027-01-31`. |
| `domutils` | `3.2.2` → `>=4.0.3` / `4.1.2` (**Major**) | **6 GHSAs** (2 High `GHSA-42h4-gpjh-8xhf`, `GHSA-67qx-9g9r-35qr`; 4 Moderate) | `@angular/build → beasties → css-select / htmlparser2 (^3.2.2)` | Inlining de CSS crítico no build sobre HTML estático controlado do repositório (sem entrada de usuário não confiável). | HTML/CSS de entrada 100% versionado no repositório e revisado por PR; não exposto a entradas externas. **Responsável:** Guardiões Digitais / `silvadiego19`. **Revisão:** TDG Angular 22 / pré-`main`. |
| `css-what` | `7.0.0` → `>=8.1.0` (**Major**) | **3 GHSAs** (Moderate: `GHSA-2xp8-p559-r942`, `GHSA-4x64-245j-54h4`, `GHSA-9j36-46c5-8qff`) | `@angular/build → beasties / css-select (^7.0.0)` | Parsing de seletores CSS durante build estático; sem entrada externa. | Mesmo controle de `domutils` (CSS próprio versionado). **Responsável:** Guardiões Digitais / `silvadiego19`. **Revisão:** TDG Angular 22 / pré-`main`. |
| `glob` e `minimatch` | `glob 13.0.7` (`>14.0.5`), `minimatch 10.2.6` (`>11.0.7`) (**Major**) | **3 GHSAs** (Moderate: `GHSA-qxr8-q827-836c`, `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`) | `@angular/cli → pacote → @npmcli/package-json / cacache / ignore-walk / @tufjs/models` | Padrões glob/minimatch de tooling CLI/instalação; sem entrada externa nem presença no bundle final. | Lockfile íntegro e execução isolada em CI/Docker sem segredos. **Responsável:** Guardiões Digitais / `silvadiego19`. **Revisão:** TDG Angular 22 / pré-`main`. |

## Revisão de exposição de runners e Docker build

- **`.github/workflows/ci-tests.yml`:** utiliza `permissions: { contents: read }` (princípio do menor privilégio), `ubuntu-latest` efêmero, sem injeção de segredos de produção/VPS durante `npm ci` ou `ng build`.
- **`Dockerfile`:** build multi-stage (`node:20-alpine AS builder` → `nginx:1.27-alpine`). A imagem final serve apenas os estáticos compilados em `/usr/share/nginx/html`, sem Node.js, npm ou `node_modules`. Nenhum segredo é montado no estágio builder.
- **Servidor de desenvolvimento (`ng serve` / `vite`):** mesmo com `vite 7.3.8` corrigindo `GHSA-p4f5-76q4-ffq7`, mantém-se a diretriz de nunca expor `ng serve` em redes não confiáveis.

## Comparação de alternativas e proposta TDG (Angular 22)

1. **Alternativa A (adotada neste PR):** overrides patch estritamente compatíveis (`vite 7.3.8` e `semver@7.7.2 → ^7.8.6`), zerando vulnerabilidades críticas (`2 → 0`) com risco mínimo de regressão e 100% de compatibilidade com Angular 20.3.
2. **Alternativa B (rejeitada):** overrides major forçados (`tar >=8`, `domutils 4`, `css-what 8`, `glob 14`, `minimatch 11`) sobre Angular 20.3 — proibida por `#135` e sem garantia de compatibilidade de API.
3. **Alternativa C (proposta TDG para próxima janela controlada):** atualização coordenada para **Angular 22 + `@angular/build` / `@angular/cli` 22.3.x + Node 22/24**:
   - **Impacto:** atualiza runtime Angular (6 apps + `pwa-shell`), `ng-packagr`, `tar >=8`, `beasties`/`domutils`/`css-what`, `glob`/`minimatch`.
   - **Esforço estimado:** 1 a 2 dias (revisão de breaking changes Angular 20 → 22, testes unitários ChromeHeadless e regressão funcional em homologação).
   - **Rollback:** reversão direta de PR/tag no `VEREDAS-PWA` e gitlink no `VEREDAS` (sem migração de banco envolvida).

## Verificações da candidata (`#135`)

- **Instalação real (`npm ci` em `node:22-alpine` descartável, scripts habilitados):** 583 pacotes instalados sem erros; `npm audit` = `17` (`0` críticas, `5` altas, `12` moderadas); `npm audit --omit=dev` = **`0`**.
- **6 builds de produção validados:** `pwa-shell`, Hub (`/canais/hub/`), Portal Aluno (`/canais/aluno/`), PWA Motorista (`/canais/motorista/`), PWA Supervisor (`/canais/supervisor/`), PWA Paciente (`/canais/paciente/`) e Portal Gestor (`APP_NAME=pwa-monitor`, `PORTAL_ROLE=manager`, `/canais/gestor/`).
- **Contratos preservados:** `base href` conferido nos 6 `index.html`; `data-portal="manager"` e `VEREDAS Gestor` confirmados no build Gestor sem resquício de `data-portal="supervisor"`; `data-portal="supervisor"` preservado no Supervisor; `npm run docs:check` **PASS** (6 arquivos).

## SBOM e reprodução

O [SBOM CycloneDX 1.5](sbom-dependencias-pwa.cdx.json) foi regenerado a partir do lockfile atualizado (`693` componentes, zero erros `ESBOMPROBLEMS`):

```text
npm sbom --sbom-format cyclonedx --package-lock-only
```

Hashes SHA-256 do checkout validado (`#135`):

- `package-lock.json`: `ad2f95c69f571dd39f3bd2b939802f451615c2cd7b6218242150d8c2acbe8644`;
- `docs/sbom-dependencias-pwa.cdx.json`: `86cb11e4d920b90785a06e9740d4ae02405f18594c3e198c2e10ee0b135a8e28`.

## Impacto entre camadas

Mudança restrita a patches de toolchain (`vite 7.3.8`, `semver 7.8.6`) e documentação/SBOM, sem alteração de API, rotas, contrato Core/PWA/Edge, GOV-04 ou contrato de publicação v4. A aceitação formal dos riscos residuais major-locked antes de promoção a `main` permanece decisão explícita dos Guardiões Digitais.
