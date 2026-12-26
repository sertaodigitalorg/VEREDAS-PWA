# Auditoria de dependências PWA

Issue: [VEREDAS #8](https://github.com/sertaodigitalorg/VEREDAS/issues/8). Situação: candidata para revisão e merge manual; não autoriza merge, promoção ou publicação.

## Escopo e método

Auditoria revalidada em 25/12/2026 com npm 11.16.0. A baseline é `origin/community` em `9bf1b59212baf998db08d485cadca2f3ea9707b6`; a proposta mantém Angular 20.3 e incorpora a baseline antes de reconciliar o lockfile. Foram executados `npm audit --json` e `npm audit --omit=dev --json` nos dois lockfiles. Os números representam pacotes sinalizados pelo npm, não advisories únicos, e podem mudar conforme a base do registro.

O recorte `--omit=dev` não comprova ausência de riscos no processo de instalação ou build. Ele apenas mostra que os achados restantes estão no grafo de desenvolvimento da resolução npm. A análise de risco abaixo considera também o Dockerfile de publicação.

| Recorte | `community` | Candidata | Variação |
| --- | ---: | ---: | ---: |
| Grafo completo | 54: 2 baixas, 16 moderadas, 31 altas, 5 críticas | 19: 12 moderadas, 5 altas, 2 críticas | -35 pacotes |
| `--omit=dev` | 6: 2 moderadas, 4 altas | 0 | -6 pacotes |

## Dependências atualizadas

Não foram usadas atualizações major, `--force` ou `--legacy-peer-deps`.

| Grupo | `community` resolvida | Candidata resolvida |
| --- | --- | --- |
| Angular runtime (`common`, `compiler`, `core`, `forms`, `platform-browser`, `router`) | 20.3.23 | 20.3.36 |
| `@angular/compiler-cli` | 20.3.23 | 20.3.36 |
| `@angular/build` e `@angular/cli` | 20.3.26 | 20.3.43 |
| `ng-packagr` | 20.3.2 | 20.3.2 |
| TypeScript | 5.9.3 | 5.9.3 |

`npm install --package-lock-only --no-audit --no-fund` confirmou que o lockfile já contém as versões máximas compatíveis com os ranges declarados nesta candidata.

## Riscos residuais

Os 19 pacotes sinalizados estão apenas no grafo de desenvolvimento:

| Severidade | Pacotes |
| --- | --- |
| Crítica | `@angular/build`, `vite` |
| Alta | `beasties`, `css-select`, `domutils`, `htmlparser2`, `tar` |
| Moderada | `@angular/cli`, `@sigstore/tuf`, `@tufjs/models`, `css-what`, `glob`, `ignore-walk`, `minimatch`, `npm-packlist`, `pacote`, `semver`, `sigstore`, `tuf-js` |

O npm oferece remediação automática para as cadeias de Angular somente com `@angular/build`/`@angular/cli` 22.3.2, uma atualização major fora do escopo autorizado. A vulnerabilidade crítica de `vite 7.3.7` está na ferramenta de desenvolvimento trazida por `@angular/build 20.3.43`; o servidor de desenvolvimento não deve ser exposto à rede não confiável.

### Avaliação específica de `tar`

O lockfile resolve `tar 7.5.24` pelas cadeias `@angular/cli → pacote 21.5.1 → tar` e `@angular/cli → pacote → node-gyp 12.4.0 → tar`. A base de advisories sinaliza travamentos, consumo de recursos e escapes por links/caminhos durante extração de arquivos. A versão corrigida indicada é `tar >= 8.0.2`, mas os consumidores atuais declaram `^7.x`; impor a major por `overrides` violaria a restrição desta entrega e não demonstraria compatibilidade suportada.

Exposição: instalação e build, não o bundle servido em produção. Mitigações existentes: lockfile com integridades, `npm ci` em builder Docker descartável, imagem final multi-stage sem Node/npm/node_modules e ausência de `tar` no recorte `--omit=dev`. Risco residual: uma dependência ou arquivo de pacote malicioso ainda poderia atingir a etapa de instalação/build. A aceitação desse risco para merge é decisão humana; a correção estrutural deve permanecer em entrega separada de atualização major do toolchain.

## Verificações da candidata

- **Instalação real:** o Dockerfile de publicação executou `npm ci` com scripts habilitados no estágio `node:20-alpine` em cada build. As seis imagens concluíram com sucesso; não foi usado `--ignore-scripts`.
- **Builds de produção:** passaram Hub (`/canais/hub/`), Portal Aluno (`/canais/aluno/`), PWA Motorista (`/canais/motorista/`), PWA Supervisor (`/canais/supervisor/`), PWA Paciente (`/canais/paciente/`) e Portal Gestor (`APP_NAME=pwa-monitor`, `PORTAL_ROLE=manager`, `/canais/gestor/`).
- **Artefatos publicados:** cada `index.html` contém o `base href` esperado; os cinco manifestos têm nome, `start_url`, `scope` e ícones; a imagem Gestor contém `data-portal="manager"`, nome `VEREDAS Gestor` e não contém o marcador de supervisor. A imagem Supervisor preserva `data-portal="supervisor"`.
- **Mesma origem HTTPS e rotas:** os 3 testes de `pwa-shell` passaram e cobrem portas locais, API pela `location.origin` pública e prefixos de Aluno, Supervisor, Hub e Gestor. A tabela de rotas preserva também Motorista e Paciente.
- **Testes afetados:** 20 testes ChromeHeadless passaram: `pwa-shell` 3, Hub 2, Portal Aluno 2, Motorista 2, Monitor/Gestor 9 e Paciente 2.
- **Validação documental:** `npm run docs:check` passou (6 arquivos, casos positivo e negativo). A validação JSON dos 5 manifestos também passou.

Avisos não bloqueantes observados: orçamento CSS excedido em 571 bytes no Motorista e 1,71 kB no Monitor/Gestor; depreciações transitivas de `rimraf 3`, `inflight`, `glob 7/13` e `ng-packagr 20.3.2`. Não foram alteradas as GitHub Actions para Node.js 24.

## SBOM e reprodução

O [SBOM CycloneDX 1.5](sbom-dependencias-pwa.cdx.json) foi regenerado a partir do lockfile e contém 638 componentes:

```text
npm sbom --sbom-format cyclonedx --package-lock-only
```

Hashes SHA-256 do checkout validado:

- `package-lock.json`: `3f1b4ff761054b3a7608308dd2528b6c8202639939d3e77b741638d7d799aa45`;
- `docs/sbom-dependencias-pwa.cdx.json`: `a9acacc53aab481c96edc2a5bc0f974f3a6e4eee166928c7952955ad0a254fe4`.

Hashes SHA-256 dos blobs preparados para versionamento (LF):

- `package-lock.json`: `7feb5e1192dbff5f211a09a3487f548bf1823e1bec1fca2192ced5fb36887447`;
- `docs/sbom-dependencias-pwa.cdx.json`: `a9acacc53aab481c96edc2a5bc0f974f3a6e4eee166928c7952955ad0a254fe4`.

A diferença do hash do lockfile no checkout decorre exclusivamente da conversão LF/CRLF configurada no ambiente; o conteúdo JSON é o mesmo.

## Impacto entre camadas

A atualização permanece limitada ao toolchain e às dependências compatíveis, sem alteração intencional de comportamento, API ou contrato Core/PWA/Edge. Não foi identificado impacto funcional percebido pelo usuário nem necessidade de PENDING_SYNC funcional. O PR preserva GOV-04 e o contrato de publicação v4 herdados de `community`.
