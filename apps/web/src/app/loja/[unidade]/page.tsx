import { weekdayInZone } from '@studio/core'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Wordmark, Wreath } from '@/components/brand/mark'
import { buttonVariants } from '@/components/ui/button'
import { Photo } from '@/components/ui/photo'
import { CabecalhoPublico } from '@/components/vitrine/cabecalho'
import { Semana } from '@/components/vitrine/horario'
import { IndiceDaCasa } from '@/components/vitrine/indice'
import { Precario } from '@/components/vitrine/precario'
import { RodapePublico } from '@/components/vitrine/rodape'
import { Sala } from '@/components/vitrine/sala'
import { dicionario, interpola, type Dicionario } from '@/i18n'
import { formatPhone } from '@/lib/format'
import { lerIdioma } from '@/lib/idioma'
import { frasePorta } from '@/server/scheduling/hoje'
import { lojaPorSlug, rede, type Loja } from '@/server/vitrine'

export const dynamic = 'force-dynamic'

/**
 * A página da loja — o endereço que vai na bio do Instagram.
 *
 * É a única tela do sistema que não serve para fazer nada: serve para a pessoa
 * decidir se quer. Por isso a ordem não é a de um formulário. Primeiro a sala,
 * do tamanho de uma sala. Depois, imediatamente, o que resolve a dúvida de quem
 * já se convenceu — onde fica, se está aberto, como se liga. Só então o resto do
 * ensaio, o preçário inteiro e, no fim, uma porta.
 *
 * O preçário completo está aqui de propósito, e não escondido atrás da marcação.
 * Preço escondido é a coisa que faz uma pessoa fechar a página e perguntar no
 * direct — o salão perde a marcação e ganha uma conversa. O preçário do estúdio
 * é impresso e está no balcão; publicá-lo não revela nada que a rua já não veja.
 *
 * O QUE MUDOU DEPOIS DA REUNIÃO: "a página está bem cansativa de ler, muita
 * coisa". Nada foi cortado do que a casa tem para dizer — cortar preçário para
 * a página parecer curta é resolver a leitura à custa da cliente. O que entrou
 * foi forma de a percorrer: uma barra colada com as secções e o botão de
 * marcar, cada bloco a entrar quando é atravessado, e a abertura a ocupar o
 * ecrã em vez de ser uma faixa. Uma página comprida não cansa; uma página
 * comprida sem mapa, sim.
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ unidade: string }>
}): Promise<Metadata> {
  const { unidade } = await params
  const [loja, idioma] = await Promise.all([lojaPorSlug(unidade), lerIdioma()])
  if (!loja) return {}

  const dic = dicionario(idioma)
  const morada = [loja.unidade.addressLine, loja.unidade.city].filter(Boolean).join(' · ')

  return {
    title: loja.unidade.name,
    description: morada || undefined,
    openGraph: {
      title: interpola(dic.meta.unidadeOg, { loja: loja.unidade.name }),
      description: morada || undefined,
      type: 'website',
      /* A capa da loja é a imagem da partilha. Sem capa, nenhuma imagem — a
         pré-visualização fica só com o texto, que é honesto, em vez de puxar
         uma fotografia de outra casa. */
      images: loja.unidade.imageUrl ? [loja.unidade.imageUrl] : undefined,
    },
  }
}

export default async function LojaPage({ params }: { params: Promise<{ unidade: string }> }) {
  const { unidade } = await params
  const [loja, marca, idioma] = await Promise.all([lojaPorSlug(unidade), rede(), lerIdioma()])
  if (!loja) notFound()

  const dic = dicionario(idioma)
  const { unidade: u, fotos, hoje, precario } = loja
  const marcar = `/agendar/${u.slug}`
  const instagram = marca?.instagram ?? null

  /* Sem capa, a primeira do ensaio abre a página — e sai da sala, para não
     aparecer duas vezes na mesma rolagem. */
  const capa = u.imageUrl ?? fotos[0]?.url ?? null
  const daSala = u.imageUrl ? fotos : fotos.slice(1)

  /* O índice só nomeia o que a página realmente tem. Uma casa sem ensaio
     fotográfico não ganha um separador "A casa" que salta para lado nenhum. */
  const seccoes = [
    temEssencial(loja, instagram) ? { id: 'onde', rotulo: dic.loja.seccaoOnde } : null,
    daSala.length > 0 ? { id: 'casa', rotulo: dic.loja.seccaoCasa } : null,
    precario.length > 0 ? { id: 'precario', rotulo: dic.loja.seccaoPrecario } : null,
  ].filter((s) => s !== null)

  return (
    <div className="chao-de-travertino flex min-h-dvh flex-col">
      <CabecalhoPublico idioma={idioma} atual={u.slug} marcar={marcar} />

      <main className="flex-1">
        <Abertura
          unidade={u}
          capa={capa}
          dic={dic}
          frase={frasePorta(hoje.estado, dic.porta, dic.dias.naFrase)}
          aberta={hoje.estado.tipo === 'aberta'}
        />

        {/* Colada logo abaixo da abertura, e a única barra colada da página:
            ver `indice.tsx` para o porquê de o cabeçalho continuar a rolar. */}
        <IndiceDaCasa
          seccoes={seccoes}
          marcar={marcar}
          textos={{ nestaCasa: dic.loja.nestaCasa, marcar: dic.comum.marcar }}
        />

        <Essencial loja={loja} instagram={instagram} dic={dic} />

        {daSala.length > 0 ? (
          /*
            O compasso das secções (aqui e nas duas seguintes): o título entra,
            a régua desenha-se, o corpo assenta — três classes, três troços da
            mesma rolagem. A secção deixou de se revelar em bloco porque um
            bloco que chega inteiro chega como parágrafo; em três tempos chega
            como página composta. No `xl`, o título pendura meio passo para a
            margem esquerda — a mancha de texto fica alinhada, o título
            sobressai dela como um título de capítulo.
          */
          <section
            id="casa"
            className="mx-auto w-full max-w-5xl scroll-mt-24 px-5 pt-16 sm:px-8 sm:pt-24"
          >
            <h2 className="revela display display-lg xl:-ml-20">{dic.loja.seccaoCasa}</h2>
            <div className="rule-bronze revela-regua mt-4 w-14" />
            <div className="revela revela-tarde mt-8 sm:mt-10">
              <Sala
                fotos={daSala}
                nome={u.name}
                textos={{
                  galeria: interpola(dic.loja.galeria, { loja: u.name }),
                  altInterior: interpola(dic.loja.altInterior, { loja: u.name }),
                  fechar: dic.comum.fechar,
                  fotoAnterior: dic.loja.fotoAnterior,
                  fotoSeguinte: dic.loja.fotoSeguinte,
                }}
              />
            </div>
          </section>
        ) : null}

        {precario.length > 0 ? (
          /*
            A FOLHA. O preçário é o único bloco da montra que é um objecto e não
            uma vista da casa: é o cartão que fica no balcão. Dar-lhe chão
            próprio — faixa de `--surface-raised` de bordo a bordo, com fio em
            cima e em baixo — é o que o separa da página em vez de o deixar a
            flutuar no mesmo bege de tudo o resto, que foi a queixa de "design
            muito simples". Não é cartão dentro de cartão nem grade de cartões:
            é uma folha, uma vez, para a secção inteira.

            E não é só aparência: a tarja alternada da tabela comparada é o bege
            da página a aparecer por baixo desta folha. Sem a folha não havia
            contraste nenhum para a tarja, e teria de se inventar uma cor.

            O feitio da faixa (`mt` fora, `py` e `max-w-5xl` dentro) é o mesmo
            do `Fecho`, logo abaixo — duas faixas de bordo a bordo na mesma
            página têm de se medir da mesma maneira.
          */
          <section
            id="precario"
            className="gume relative mt-16 scroll-mt-24 overflow-hidden border-y border-(--border-subtle) bg-(--surface-raised) py-16 sm:mt-24 sm:py-24"
          >
            {/*
              A coroa em relevo seco no canto da folha — a marca de água do
              cartão impresso que fica no balcão. 4.5% de opacidade na cor do
              texto forte: vê-se quando se procura, não compete com os preços.
            */}
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -bottom-24 aspect-square w-[26rem] text-(--text-strong) opacity-[0.045]"
            >
              <Wreath />
            </div>

            <div className="relative mx-auto w-full max-w-5xl px-5 sm:px-8">
              <h2 className="revela display display-lg xl:-ml-20">{dic.loja.seccaoPrecario}</h2>
              <div className="rule-bronze revela-regua mt-4 w-14" />
              {/* Sem parágrafo de abertura: a ressalva sobre cabelo comprido e
                  grande volume já está ao pé do bloco a que se aplica, que é
                  onde a dúvida aparece. Dizê-la duas vezes era a "muita coisa"
                  da queixa em ponto pequeno. */}
              <div className="revela revela-tarde mt-10 sm:mt-14">
                <Precario
                  grupos={precario}
                  textos={{ categorias: dic.loja.categoriasDoPrecario, desde: dic.comum.desde }}
                />
              </div>
            </div>
          </section>
        ) : null}

        <Fecho unidade={u} marcar={marcar} dic={dic} />
      </main>

      <RodapePublico idioma={idioma} atual={u.slug} />
    </div>
  )
}

/**
 * A abertura. A fotografia é do tamanho de uma sala e o nome é escrito por
 * cima dela — o logotipo já está na faixa acima, então aqui vale só o lugar.
 *
 * `svh` e não `vh` nem `dvh`: no telemóvel, `dvh` muda de valor enquanto a
 * barra de endereço encolhe, e a fotografia mudava de altura a meio da
 * rolagem. `svh` é a altura pequena e estável — a abertura não salta.
 *
 * O estado da porta passa a pastilha, o mesmo objecto do painel das casas: é a
 * única informação desta faixa que muda ao longo do dia, e informação que muda
 * quer contorno próprio em vez de se confundir com o nome da casa.
 */
function Abertura({
  unidade,
  capa,
  dic,
  frase,
  aberta,
}: {
  unidade: Loja['unidade']
  capa: string | null
  dic: Dicionario
  frase: string | null
  aberta: boolean
}) {
  return (
    <section className="relative overflow-hidden">
      <Photo
        src={capa}
        alt={interpola(dic.loja.altSalao, { loja: unidade.name })}
        name={unidade.name}
        priority
        paralaxe
        sizes="100vw"
        className="luz-baixa h-[clamp(24rem,74svh,44rem)] w-full"
      />

      <div
        className="scrim-photo pointer-events-none absolute inset-x-0 bottom-0 h-3/5"
        aria-hidden
      />

      {/* `heroi-passagem`: a legenda despede-se quando a rolagem leva o herói
          — o texto pertence à fotografia, não à página, e sai com ela. */}
      <div className="heroi-passagem absolute inset-x-0 bottom-0">
        <div className="mx-auto w-full max-w-5xl px-5 pb-9 sm:px-8 sm:pb-14">
          {frase ? (
            /* Esmalte sólido, não vidro: a pastilha é um objecto pousado na
               fotografia, e um objecto tem cor própria e um fio de contorno. */
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-(--surface-ink) px-3 py-1.5 text-[0.75rem] text-(--on-ink) ring-1 ring-(--border-on-ink) ring-inset">
              {aberta ? (
                <span className="h-1.5 w-1.5 rounded-full bg-(--on-ink-accent)" aria-hidden />
              ) : null}
              {frase}
            </p>
          ) : null}

          <h1 className="display display-hero text-(--on-ink)">{unidade.name}</h1>
          {/* A morada em itálico logo sob o nome — a capa de um livro diz o
              título e diz onde. É a informação que decide "é perto de mim?"
              sem obrigar a rolar até ao essencial. */}
          {unidade.addressLine ? (
            <p className="display display-md mt-3 max-w-[28ch] text-(--on-ink-muted) italic">
              {unidade.addressLine}
            </p>
          ) : null}
          <div className="rule-bronze-on-ink mt-5 w-16" />
        </div>
      </div>
    </section>
  )
}

/**
 * Há alguma coisa para pôr em "Onde nos encontra"?
 *
 * A pergunta é feita em dois sítios — pelo índice, para decidir se nomeia a
 * secção, e pela própria secção, para decidir se existe — e as duas respostas
 * têm de ser a mesma. Um separador que salta para uma secção que não foi
 * desenhada é pior do que não ter separador nenhum.
 */
function temEssencial(loja: Loja, instagram: string | null): boolean {
  const { unidade: u, semana } = loja
  return Boolean(u.addressLine) || semana.length > 0 || Boolean(u.phone || u.email || instagram)
}

/**
 * Onde nos encontra — a placa da porta, e não três colunas apagadas.
 *
 * A queixa da reunião foi literal: "morada e horário meio apagado, morto". E era
 * verdade por três motivos somados. Este bloco era o único da página sem voz de
 * display e sem régua de bronze, num sítio onde as vizinhas ("A casa",
 * "Preçário") têm as duas; tinha a letra mais pequena da montra a dizer a
 * informação mais procurada dela; e respirava metade do que as vizinhas
 * respiram. Três sinais de "isto é rodapé" numa secção que é a razão de metade
 * das visitas.
 *
 * A correção não foi escurecer o cinzento — o contraste já passava. Foi dar-lhe
 * o peso que o conteúdo tem. A morada e o estado da porta passam a Bodoni, que
 * é a voz que esta casa usa quando fala a sério, e são hoje o segundo e o
 * terceiro maior tipo da página, atrás só do nome da loja. O bloco ganha fundo
 * próprio e o ar das outras secções.
 *
 * Duas colunas desiguais, e não três iguais: morada e horário são o que se
 * procura, contacto é o que se usa depois de decidir. Três colunas do mesmo
 * tamanho diziam que as três perguntas pesam o mesmo, e não pesam.
 *
 * Cada bloco só existe se tiver o que dizer. Sem horário cadastrado, não há
 * coluna de horário: a página não escreve "a consultar" sobre um campo vazio,
 * porque quem lê isso entende "fechado".
 */
function Essencial({
  loja,
  instagram,
  dic,
}: {
  loja: Loja
  instagram: string | null
  dic: Dicionario
}) {
  const { unidade: u, hoje, semana } = loja
  const frase = frasePorta(hoje.estado, dic.porta, dic.dias.naFrase)
  const aberta = hoje.estado.tipo === 'aberta'
  const diaDeHoje = weekdayInZone(new Date(), u.timezone)

  const localidade = [u.postalCode, u.city].filter(Boolean).join(' ')
  const morada = [u.addressLine, localidade].filter(Boolean).join(', ')
  const mapa = morada
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `Nohora Ramirez ${u.name}, ${morada}`,
      )}`
    : null

  if (!temEssencial(loja, instagram)) return null

  return (
    <section
      id="onde"
      className="scroll-mt-24 border-y border-(--border-subtle) bg-(--surface-sunken)"
    >
      <div className="mx-auto w-full max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        <h2 className="revela display display-lg xl:-ml-20">{dic.loja.seccaoOnde}</h2>
        <div className="rule-bronze revela-regua mt-4 w-14" />

        <div className="revela revela-tarde mt-10 grid gap-12 sm:mt-14 sm:grid-cols-12 sm:gap-14">
          {morada ? (
            <div className="sm:col-span-7">
              <h3 className="label-caps text-muted">{dic.loja.morada}</h3>

              {/* A rua em Bodoni. É a linha que a cliente copia para o mapa e a
                  que ela lê em voz alta ao motorista — merece o corpo que tem. */}
              <p className="display display-md mt-4 max-w-[22ch] leading-[1.14] text-(--text-strong)">
                {u.addressLine}
              </p>
              {localidade ? (
                <p className="text-body mt-2.5 text-[1.0625rem]">{localidade}</p>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
                {mapa ? (
                  <a
                    href={mapa}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[0.9375rem] text-(--accent-ink) underline decoration-(--accent)/40 underline-offset-4 transition-colors hover:decoration-(--accent)"
                  >
                    {dic.loja.verNoMapa}
                  </a>
                ) : null}
                {u.phone ? (
                  /* `tel:` e não texto: quem chega do Instagram está no
                     telemóvel, e a chamada é a marcação de quem não quer
                     marcar por app. */
                  <a
                    href={`tel:${u.phone}`}
                    className="tnum text-[0.9375rem] text-(--text-strong) underline decoration-(--border-strong) underline-offset-4 transition-colors hover:decoration-(--text-strong)"
                  >
                    {formatPhone(u.phone)}
                  </a>
                ) : null}
              </div>

              {u.email || instagram ? (
                <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-(--border-subtle) pt-6">
                  {u.email ? (
                    <a
                      href={`mailto:${u.email}`}
                      className="text-body text-[0.9375rem] break-all hover:text-(--text-strong)"
                    >
                      {u.email}
                    </a>
                  ) : null}
                  {instagram ? (
                    <a
                      href={`https://instagram.com/${instagram}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-body text-[0.9375rem] hover:text-(--text-strong)"
                    >
                      @{instagram}
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {semana.length > 0 ? (
            <div className="sm:col-span-5">
              <h3 className="label-caps text-muted">{dic.loja.horario}</h3>

              {/* O estado da porta é a pergunta que traz a pessoa a esta secção.
                  Estava numa linha de 15px entre outras duas; agora é a segunda
                  voz da página. */}
              {frase ? (
                <p className="display display-md mt-4 flex items-baseline gap-3 text-(--text-strong)">
                  {aberta ? (
                    <span
                      aria-hidden
                      className="h-2 w-2 shrink-0 translate-y-[-0.3em] rounded-full bg-(--accent)"
                    />
                  ) : null}
                  {frase}
                </p>
              ) : null}

              <Semana
                semana={semana}
                hoje={diaDeHoje}
                dias={dic.dias.longos}
                gram={dic.gramatica}
                encerrado={dic.porta.encerrado}
                className="mt-7"
              />

              {hoje.excecao ? (
                <p className="text-muted mt-5 text-[0.875rem] italic">
                  {dic.loja.horarioEspecial}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/**
 * O fecho. Uma porta, não um muro de opções.
 *
 * Faixa de tinta porque é o gesto que o sistema já usa para "aqui é a marca a
 * falar" — a mesma faixa do topo, agora do tamanho de um bloco. O telefone fica
 * ao lado do botão em vez de dentro dele: são duas maneiras diferentes de a
 * mesma pessoa marcar, e uma não é o plano B da outra.
 */
function Fecho({
  unidade,
  marcar,
  dic,
}: {
  unidade: Loja['unidade']
  marcar: string
  dic: Dicionario
}) {
  return (
    <section className="relative mt-16 overflow-hidden bg-(--surface-ink) text-(--on-ink) sm:mt-24">
      {/*
        A coroa cortada pela margem ESQUERDA — o espelho da abertura de
        `/loja`, que a corta pela direita. Quem veio de lá fecha o arco; quem
        não veio ganha só textura. Bookend, não repetição.
      */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-0 aspect-square w-[clamp(14rem,30vw,26rem)] -translate-x-[38%] -translate-y-1/2 text-(--on-ink-accent) opacity-[0.08]"
      >
        <Wreath />
      </div>

      <div className="revela-lento relative mx-auto w-full max-w-5xl px-5 py-16 text-center sm:px-8 sm:py-24">
        <Wordmark size="lg" className="text-(--on-ink)" />

        {/* A última frase da página em itálico de display: é a única frase da
            montra em que a casa fala de si, e diz-se com a voz de capa. */}
        <p className="display display-md mx-auto mt-8 max-w-[26ch] text-(--on-ink) italic">
          {dic.loja.fecho}
        </p>

        <div className="mt-9 flex flex-col items-center gap-4">
          <Link href={marcar as never} className={buttonVariants({ variant: 'on-ink', size: 'xl' })}>
            {interpola(dic.loja.marcarEm, { loja: unidade.name })}
          </Link>
          {unidade.phone ? (
            <a
              href={`tel:${unidade.phone}`}
              className="tnum text-[0.9375rem] text-(--on-ink-muted) transition-colors hover:text-(--on-ink)"
            >
              {interpola(dic.loja.ouLigue, { telefone: formatPhone(unidade.phone) })}
            </a>
          ) : null}
        </div>
      </div>
    </section>
  )
}
