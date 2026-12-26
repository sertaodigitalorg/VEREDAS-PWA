#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import process from 'node:process';

const stableIssue = 'https://github.com/sertaodigitalorg/VEREDAS/issues/83';
const canonicalPath = 'docs/definition-of-done-gate-local.md';
const branchUrl =
  /sertaodigitalorg\/VEREDAS\/blob\/\S+\/docs\/definition-of-done-gate-local\.md/i;
const requiredFiles = [
  'AGENTS.md',
  'CONTRIBUTING.md',
  '.github/ISSUE_TEMPLATE/trabalho.md',
  '.github/pull_request_template.md',
  '.github/copilot-instructions.md',
  'docs/governanca-contribuicoes.md',
];

function validatePolicyText(text) {
  const errors = [];
  if (!text.includes(stableIssue)) errors.push('falta o link estável de VEREDAS#83');
  if (!text.includes(canonicalPath)) errors.push(`falta o caminho canônico ${canonicalPath}`);
  if (branchUrl.test(text)) errors.push('contém link instável de branch');
  if (!/unitári[oa]s?/iu.test(text)) errors.push('falta requisito de testes unitários');
  if (!/funcion(?:al|ais)/iu.test(text)) {
    errors.push('falta requisito de testes funcionais');
  }
  if (!/\bN\/A\b/.test(text)) errors.push('falta tratamento de N/A');
  if (!/\bPASS\b/.test(text)) errors.push('falta regra explícita de PASS');
  if (!/\bPENDING_SYNC\b/.test(text)) errors.push('falta tratamento de PENDING_SYNC');
  return errors;
}

async function validateRepository() {
  const errors = [];
  for (const file of requiredFiles) {
    let text;
    try {
      text = await readFile(resolve(file), 'utf8');
    } catch {
      errors.push(`${file}: arquivo obrigatório ausente ou ilegível`);
      continue;
    }
    for (const error of validatePolicyText(text)) errors.push(`${file}: ${error}`);
  }

  const pullTemplate = await readFile(resolve('.github/pull_request_template.md'), 'utf8');
  for (const field of ['Issues:', 'Refs ', 'SHA exato', 'positivos e negativos']) {
    if (!pullTemplate.includes(field)) errors.push(`.github/pull_request_template.md: falta ${field}`);
  }

  const issueTemplate = await readFile(resolve('.github/ISSUE_TEMPLATE/trabalho.md'), 'utf8');
  if (!issueTemplate.includes('Branch sugerida:')) {
    errors.push('.github/ISSUE_TEMPLATE/trabalho.md: falta sugestão de branch');
  }
  return errors;
}

function selfTest() {
  const positive = [
    stableIssue,
    canonicalPath,
    'testes unitários e funcionais',
    'N/A justificado',
    'PASS',
    'PENDING_SYNC',
  ].join('\n');
  const positiveErrors = validatePolicyText(positive);
  if (positiveErrors.length !== 0) {
    throw new Error(`autoteste positivo falhou: ${positiveErrors.join('; ')}`);
  }

  const missingTests = positive.replace('testes unitários e funcionais', 'validação');
  const branchLink = `https://github.com/sertaodigitalorg/VEREDAS/blob/main/${canonicalPath}`;
  const unstable = positive + '\n' + branchLink;
  if (!validatePolicyText(missingTests).some((message) => message.includes('testes'))) {
    throw new Error('autoteste negativo não rejeitou a ausência de testes');
  }
  if (!validatePolicyText(unstable).some((message) => message.includes('instável'))) {
    throw new Error('autoteste negativo não rejeitou o link de branch');
  }
}

try {
  if (process.argv.includes('--self-test')) selfTest();
  const errors = await validateRepository();
  if (errors.length) {
    console.error('Validação documental falhou:');
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Validação documental PASS (${requiredFiles.length} arquivos; casos positivo/negativo).`,
    );
  }
} catch (error) {
  console.error(`Validação documental falhou: ${error.message}`);
  process.exitCode = 1;
}
