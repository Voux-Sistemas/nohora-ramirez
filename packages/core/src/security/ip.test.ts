import { describe, expect, it } from 'vitest'
import { IP_DESCONHECIDO, eInterno, ipDeQuemChamou } from './ip.js'

/**
 * O que estes casos defendem é um só facto: o primeiro item da lista é escrito
 * por quem faz o pedido. Se alguma vez voltar a ser ele o escolhido, todos os
 * freios por IP deixam de contar — e nada mais no sistema dá sinal disso.
 */
describe('ipDeQuemChamou', () => {
  it('ignora o endereço que o atacante escreveu à frente', () => {
    /* O proxy acrescenta à direita. `1.2.3.4` é invenção de quem chamou. */
    expect(ipDeQuemChamou('1.2.3.4, 203.0.113.9')).toBe('203.0.113.9')
  })

  it('salta os saltos internos da plataforma e fica no último público', () => {
    expect(ipDeQuemChamou('9.9.9.9, 203.0.113.9, 10.1.2.3, 100.64.0.7')).toBe('203.0.113.9')
  })

  it('serve o caso simples de um proxy só', () => {
    expect(ipDeQuemChamou('203.0.113.9')).toBe('203.0.113.9')
  })

  it('não deixa forjar pondo dois públicos à frente', () => {
    /* Mesmo que ele escreva uma lista inteira, o proxy escreve depois. */
    expect(ipDeQuemChamou('8.8.8.8, 1.1.1.1, 203.0.113.9')).toBe('203.0.113.9')
  })

  it('cai no último quando só há rede interna — desenvolvimento e sondas', () => {
    expect(ipDeQuemChamou('10.0.0.1, 10.0.0.2')).toBe('10.0.0.2')
    expect(ipDeQuemChamou('::1')).toBe('::1')
  })

  it('desmascara o IPv4 vestido de IPv6', () => {
    expect(ipDeQuemChamou('203.0.113.9, ::ffff:10.0.0.1')).toBe('203.0.113.9')
  })

  it('tira os colchetes e a porta que alguns proxies escrevem', () => {
    expect(ipDeQuemChamou('[2001:db8::1]:443')).toBe('2001:db8::1')
  })

  it('usa o x-real-ip só quando não há lista nenhuma', () => {
    expect(ipDeQuemChamou(null, '203.0.113.9')).toBe('203.0.113.9')
    expect(ipDeQuemChamou('  ,  ', '203.0.113.9')).toBe('203.0.113.9')
  })

  it('devolve um valor mesmo sem cabeçalho — o freio precisa de uma chave', () => {
    expect(ipDeQuemChamou(null, null)).toBe(IP_DESCONHECIDO)
    expect(ipDeQuemChamou(undefined)).toBe(IP_DESCONHECIDO)
  })
})

describe('eInterno', () => {
  it('conhece as redes que não vêm da internet', () => {
    for (const ip of ['10.0.0.1', '172.16.0.1', '172.31.255.254', '192.168.1.1', '127.0.0.1',
      '169.254.1.1', '100.64.0.1', '100.127.255.255', '::1', 'fd00::1', 'fe80::1']) {
      expect(eInterno(ip), ip).toBe(true)
    }
  })

  it('deixa passar o que é mesmo de fora', () => {
    for (const ip of ['203.0.113.9', '8.8.8.8', '172.32.0.1', '100.128.0.1', '2001:db8::1']) {
      expect(eInterno(ip), ip).toBe(false)
    }
  })

  it('trata lixo como interno — chave de freio, nunca porta aberta', () => {
    expect(eInterno('não é um ip')).toBe(true)
    expect(eInterno('999.1.1.1')).toBe(true)
    expect(eInterno('')).toBe(true)
  })
})
