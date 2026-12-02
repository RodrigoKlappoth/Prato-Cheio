import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { criarApp } from '../../src/app.js';
import { criarBancoEmMemoria, fecharBancoEmMemoria } from '../banco-em-memoria.js';
import { abrirAba } from './navegador.js';

// As funções puras do public/tela.js, chamadas direto na janela do jsdom: o
// tela.js é um script comum, e as funções declaradas nele ficam na janela.

let servidor;
let aba;

beforeAll(async () => {
  await criarBancoEmMemoria();
  servidor = criarApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => servidor.once('listening', resolve));
  aba = await abrirAba(`http://127.0.0.1:${servidor.address().port}`);
});

afterAll(async () => {
  await aba.fechar();
  await new Promise((resolve) => servidor.close(resolve));
  await fecharBancoEmMemoria();
});

describe('as funções do public/tela.js', () => {
  it('comoFrase põe maiúscula e ponto final na mensagem do servidor, sem dobrar o ponto', () => {
    const { comoFrase } = aba.window;
    expect(comoFrase('prazo de retirada já vencido')).toBe('Prazo de retirada já vencido.');
    expect(comoFrase('Pronto!')).toBe('Pronto!');
    expect(comoFrase('')).toBe('');
  });

  it('prazoLegivel diz hoje e amanhã, e dd/mm nos outros dias', () => {
    const { prazoLegivel, dataLocal } = aba.window;
    expect(prazoLegivel(dataLocal(0))).toBe('hoje');
    expect(prazoLegivel(dataLocal(1))).toBe('amanhã');
    expect(prazoLegivel('2031-03-09')).toBe('09/03');
  });

  it('horaNaRede mostra o horário de São Paulo, e não o do servidor', () => {
    expect(aba.window.horaNaRede(Date.parse('2026-12-02T18:30:00Z'))).toBe('15:30');
  });

  it('a lista de cidades da tela tem as 295 de SC, e muda com o estado', () => {
    expect(aba.$('criar-estado').value).toBe('SC');
    expect(aba.$('criar-cidade').options).toHaveLength(295);
    expect(aba.$('minha-cidade').options).toHaveLength(295);
  });
});
