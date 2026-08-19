'use server'

import { redirect } from 'next/navigation'
import { dicionario } from '@/i18n'
import { lerIdioma } from '@/lib/idioma'
import { verifyOtp } from '@/server/auth/otp'
import { RULES, forgive, hit } from '@/server/security/rate-limit'
import { clientIp } from '@/server/security/request'

export interface CodeState {
  error?: string
}

export async function confirmarCodigo(_state: CodeState, formData: FormData): Promise<CodeState> {
  const erros = dicionario(await lerIdioma()).conta.erros

  /*
    O freio por IP, que faltava a esta metade da porta. Pedir o código já era
    contado (`codigoOtp` em `entrar/actions.ts`); conferi-lo não era, e uma
    server action é um endereço por si — ninguém precisa do formulário para lhe
    bater. As cinco tentativas que o banco conta são por código: expiram com
    ele, e quem varre uma lista de telemóveis estreia cinco novas em cada
    número. Este conta a pessoa, não o código.
  */
  const ip = await clientIp()
  const chave = `otp-verificar:${ip}`
  if (!hit(chave, RULES.verificacaoOtp).ok) {
    return { error: erros.muitasTentativas }
  }

  const phone = String(formData.get('telefone') ?? '')
  const codigo = String(formData.get('codigo') ?? '').trim()
  if (!phone) return { error: erros.telefoneEmFalta }
  if (!codigo) return { error: erros.codigoEmFalta }

  const result = await verifyOtp(phone, codigo)
  if (!result.ok) return { error: erros.codigo[result.motivo] }

  /* Acertou: o orçamento volta atrás. Quem entra na própria conta não gasta
     tentativas de ninguém, e a cliente que se enganou duas vezes antes não
     fica de castigo pelo resto da manhã. */
  forgive(chave)

  redirect('/conta')
}
