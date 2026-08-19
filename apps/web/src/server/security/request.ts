import 'server-only'

import { ipDeQuemChamou } from '@studio/core'
import { headers } from 'next/headers'

/**
 * De onde veio o pedido.
 *
 * A regra inteira vive em `@studio/core` (`security/ip.ts`), com testes — é ela
 * que decide se os freios de volume valem alguma coisa, e a leitura errada não
 * dá erro nenhum: o site continua a responder e os freios é que deixam de
 * existir, em silêncio.
 *
 * O resumo: `x-forwarded-for` é escrito por quem chama, e o proxy acrescenta ao
 * fim. Por isso lê-se da direita para a esquerda, saltando a rede interna da
 * plataforma, até ao primeiro endereço público — o mais à direita que ainda
 * pode ser de fora é o mais à direita que o atacante não conseguiu escrever.
 */
export async function clientIp(): Promise<string> {
  const h = await headers()
  return ipDeQuemChamou(h.get('x-forwarded-for'), h.get('x-real-ip'))
}
