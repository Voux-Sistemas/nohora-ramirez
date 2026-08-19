import { describe, expect, it } from 'vitest'
import { createRateLimiter, type Rule } from './rate-limit.js'

/** Regra curta e legível: três tentativas por minuto. */
const REGRA: Rule = { limit: 3, windowSec: 60 }

const T0 = 1_700_000_000_000

describe('rate limiter', () => {
  it('deixa passar até o limite e barra a seguinte', () => {
    const freio = createRateLimiter()

    expect(freio.hit('a', REGRA, T0).ok).toBe(true)
    expect(freio.hit('a', REGRA, T0 + 1000).ok).toBe(true)
    expect(freio.hit('a', REGRA, T0 + 2000).ok).toBe(true)

    const barrado = freio.hit('a', REGRA, T0 + 3000)
    expect(barrado.ok).toBe(false)
    expect(barrado.retryAfterSec).toBe(57)
  })

  it('conta cada chave separadamente', () => {
    const freio = createRateLimiter()

    for (let i = 0; i < 3; i += 1) freio.hit('a', REGRA, T0 + i)
    expect(freio.hit('a', REGRA, T0 + 10).ok).toBe(false)
    // Outro IP não paga pelo primeiro.
    expect(freio.hit('b', REGRA, T0 + 10).ok).toBe(true)
  })

  it('libera vaga conforme o acerto antigo sai da janela', () => {
    const freio = createRateLimiter()

    freio.hit('a', REGRA, T0)
    freio.hit('a', REGRA, T0 + 30_000)
    freio.hit('a', REGRA, T0 + 40_000)
    expect(freio.hit('a', REGRA, T0 + 50_000).ok).toBe(false)

    // Um milissegundo depois do primeiro completar 60s, a vaga dele abre.
    expect(freio.hit('a', REGRA, T0 + 60_001).ok).toBe(true)
  })

  it('não deixa passar o dobro na virada — o buraco da janela fixa', () => {
    const freio = createRateLimiter()

    // Três no fim de um minuto.
    freio.hit('a', REGRA, T0 + 57_000)
    freio.hit('a', REGRA, T0 + 58_000)
    freio.hit('a', REGRA, T0 + 59_000)

    // Numa janela fixa, o relógio virou e liberaria três de uma vez.
    expect(freio.hit('a', REGRA, T0 + 61_000).ok).toBe(false)
  })

  it('perdoa a tentativa que deu certo', () => {
    const freio = createRateLimiter()

    freio.hit('a', REGRA, T0)
    freio.hit('a', REGRA, T0 + 1000)
    freio.hit('a', REGRA, T0 + 2000)
    expect(freio.hit('a', REGRA, T0 + 3000).ok).toBe(false)

    freio.forgive('a')
    expect(freio.hit('a', REGRA, T0 + 3000).ok).toBe(true)
  })

  it('esquece a chave quando o perdão zera a contagem', () => {
    const freio = createRateLimiter()

    freio.hit('a', REGRA, T0)
    expect(freio.size()).toBe(1)

    freio.forgive('a')
    expect(freio.size()).toBe(0)
  })

  it('perdoar chave desconhecida não quebra nada', () => {
    const freio = createRateLimiter()
    expect(() => freio.forgive('nunca-vista')).not.toThrow()
  })

  it('não acumula instante vencido dentro da chave', () => {
    const freio = createRateLimiter()

    freio.hit('a', REGRA, T0)
    freio.hit('a', REGRA, T0 + 120_000)
    // O primeiro saiu da janela; a chave não guarda dois.
    expect(freio.hit('a', REGRA, T0 + 120_001).ok).toBe(true)
    expect(freio.hit('a', REGRA, T0 + 120_002).ok).toBe(true)
    expect(freio.hit('a', REGRA, T0 + 120_003).ok).toBe(false)
  })

  /*
    A defesa a não virar o ataque: dez mil chaves *vivas* não podem fazer com
    que cada pedido seguinte varra o mapa inteiro. O teste mede pelo efeito
    observável — o mapa encolhe e não volta a encher a cada acerto.
  */
  it('com o mapa cheio de chaves vivas, despeja em vez de varrer a cada acerto', () => {
    const freio = createRateLimiter()

    for (let i = 0; i < 10_000; i += 1) freio.hit(`chave-${i}`, REGRA, T0)
    expect(freio.size()).toBe(10_000)

    // A chave 10 000 obriga à varredura; nada está vencido, portanto despeja.
    freio.hit('gota', REGRA, T0 + 1)
    expect(freio.size()).toBeLessThan(10_000)
  })

  it('varre no máximo uma vez por intervalo', () => {
    const freio = createRateLimiter()

    for (let i = 0; i < 10_000; i += 1) freio.hit(`chave-${i}`, REGRA, T0)
    freio.hit('gota', REGRA, T0 + 1)
    const depoisDaPrimeira = freio.size()

    // Volta a encher acima do teto no mesmo intervalo: não varre outra vez.
    for (let i = 0; i < 10_000 - depoisDaPrimeira + 5; i += 1) {
      freio.hit(`nova-${i}`, REGRA, T0 + 2)
    }
    expect(freio.size()).toBeGreaterThan(10_000)

    // Passado o intervalo, a varredura volta a poder correr.
    freio.hit('outra-gota', REGRA, T0 + 31_000)
    expect(freio.size()).toBeLessThan(10_000)
  })

  it('a chave vencida sai na varredura, e a viva fica', () => {
    const freio = createRateLimiter()

    freio.hit('velha', REGRA, T0)
    for (let i = 0; i < 9_999; i += 1) freio.hit(`chave-${i}`, REGRA, T0 + 16 * 60_000)

    // A 10 000.ª entrada dispara a varredura: 'velha' passou dos 15 minutos.
    freio.hit('gota', REGRA, T0 + 16 * 60_000)
    expect(freio.hit('velha', REGRA, T0 + 16 * 60_000).ok).toBe(true)
  })
})
