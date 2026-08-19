/**
 * De quem é o pedido, quando ele chega por trás de um proxy.
 *
 * `X-Forwarded-For` é uma lista, e a leitura ingénua — ficar com o primeiro
 * item — é a porta pela qual todos os freios por IP se contornam. O cabeçalho é
 * escrito por quem faz o pedido: qualquer pessoa manda
 * `X-Forwarded-For: 1.2.3.4`, e um proxy que **acrescenta** (o comportamento
 * normal, e o que a Railway faz) entrega-nos `1.2.3.4, <o verdadeiro>`. Ficar
 * com o primeiro é ficar com o que o atacante escreveu — e aí ele roda um
 * número a cada tentativa e o freio de login, o de recuperação de senha, o de
 * marcação e o do código de instalação passam todos a não existir.
 *
 * A regra certa lê-se **da direita para a esquerda**: o que o nosso proxy
 * acrescentou é o último, e é o único item da lista em que se pode confiar.
 *
 * Não basta ficar com o último, porém, porque a plataforma pode acrescentar
 * saltos internos depois dele. Por isso a leitura anda da direita para a
 * esquerda e **salta os endereços de rede interna** — 10.x, 192.168.x, o
 * intervalo de CGNAT, as ligações locais, o ULA do IPv6 — até encontrar o
 * primeiro endereço público. Esse é o mais à direita que ainda pode ser de
 * fora, portanto é o mais à direita que o atacante não conseguiu escrever: para
 * o forjar teria de o pôr **depois** do que o proxy acrescenta, e isso ele não
 * consegue.
 *
 * Se não houver nenhum público — desenvolvimento local, teste, sonda interna —
 * devolve-se o último item na mesma. Aí o freio conta por rede interna, que é o
 * que se quer quando quem chama está dentro de casa.
 */

/** O que sobra quando não há cabeçalho nenhum. */
export const IP_DESCONHECIDO = 'desconhecido'

/*
  Um IPv4 vindo em forma de IPv6 (`::ffff:10.0.0.1`) é o mesmo endereço com
  outra roupa, e é assim que o Node os entrega quando o socket é dual-stack.
  Sem esta linha, um salto interno disfarçado passava por público.
*/
function normalizar(bruto: string): string {
  const limpo = bruto.trim().toLowerCase()
  /* `[2001:db8::1]:443` — a forma com porta que alguns proxies escrevem. */
  const semColchetes = limpo.startsWith('[') ? limpo.slice(1, limpo.indexOf(']')) : limpo
  if (semColchetes.startsWith('::ffff:')) return semColchetes.slice(7)
  return semColchetes
}

/**
 * Endereço que não pode ter vindo da internet: rede privada, loopback, ligação
 * local, CGNAT, ou o ULA e o link-local do IPv6.
 *
 * O CGNAT (`100.64.0.0/10`) entra na lista porque é o que as plataformas usam
 * na rede entre a borda e o contentor. Uma cliente atrás de CGNAT da operadora
 * chega-nos com o endereço público que a operadora lhe deu — o `100.64` dela
 * nunca sai da rede da operadora, portanto não há ninguém legítimo a perder.
 */
export function eInterno(bruto: string): boolean {
  const ip = normalizar(bruto)
  if (ip === '') return true

  if (ip.includes(':')) {
    /* IPv6: loopback, ULA (`fc00::/7`) e link-local (`fe80::/10`). */
    if (ip === '::1' || ip === '::') return true
    const inicio = ip.slice(0, 2)
    return inicio === 'fc' || inicio === 'fd' || ip.startsWith('fe8') || ip.startsWith('fe9') ||
      ip.startsWith('fea') || ip.startsWith('feb')
  }

  const partes = ip.split('.')
  if (partes.length !== 4) return true
  const octetos = partes.map((p) => Number(p))
  if (octetos.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true

  const [a, b] = octetos as [number, number, number, number]
  if (a === 10 || a === 127 || a === 0) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 169 && b === 254) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

/**
 * O endereço de quem chamou, a partir dos cabeçalhos do proxy.
 *
 * Função pura de propósito: é a regra que decide se os freios de volume valem
 * alguma coisa, e uma regra dessas prova-se com teste, não abrindo um ecrã.
 */
export function ipDeQuemChamou(
  forwardedFor: string | null | undefined,
  realIp?: string | null,
): string {
  const lista = (forwardedFor ?? '')
    .split(',')
    .map((item) => normalizar(item))
    .filter((item) => item !== '')

  if (lista.length > 0) {
    for (let i = lista.length - 1; i >= 0; i--) {
      const candidato = lista[i]!
      if (!eInterno(candidato)) return candidato
    }
    /* Só saltos internos: o último é o mais perto de nós, e é o que serve para
       contar em desenvolvimento e nas sondas de dentro da plataforma. */
    return lista[lista.length - 1]!
  }

  const real = realIp ? normalizar(realIp) : ''
  return real === '' ? IP_DESCONHECIDO : real
}
