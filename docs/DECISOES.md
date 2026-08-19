# Registo de decisões (ADR)

Toda decisão técnica relevante entra aqui, com data e motivo. Nunca apagar uma decisão — se mudar, adicionar uma nova revogando a anterior.

---

## ADR-001 · Infraestrutura no Railway
**Data:** 2026-08-04 · **Status:** aceita · **Parcialmente revogada pelo ADR-009** (o banco sai do Railway; o resto vale)

Todo o stack corre no Railway: app Next.js, PostgreSQL gerido, worker de jobs e servidor de realtime.

**Motivo:** controlo total sobre a regra de negócio (comissão, comanda e disponibilidade são lógica de servidor, não de RLS), custo previsível (~US$ 30/mês nessa escala), sem vendor lock, e o Railway já está integrado ao ambiente de desenvolvimento.

**Alternativa descartada:** Supabase + Vercel. Chegaria mais rápido ao MVP, mas a regra multi-unidade × multi-papel via RLS ficaria complexa e espalharia lógica de negócio pelo banco.

---

## ADR-002 · MVP é agendamento; comanda e caixa só na Fase 2
**Data:** 2026-08-04 · **Status:** aceita

A Fase 1 entrega apenas o ciclo de agendamento multi-unidade com lembretes. Comanda, caixa, comissão e pagamento entram na Fase 2, depois de a Fase 1 estar a correr de verdade numa unidade.

**Motivo:** tentar entregar operação financeira junto com agendamento é o padrão de falha desse tipo de projeto. Cada fase tem critério de pronto e nada entra fora de fase.

---

## ADR-003 · Asaas como gateway de pagamento
**Data:** 2026-08-04 · **Status:** **revogada pelo ADR-010** (gateway brasileiro; o salão é português)

Sinal antecipado via Pix e links de pagamento pelo Asaas.

**Motivo:** melhor aderência a negócio de serviço no Brasil, Pix instantâneo com webhook confiável, split nativo (útil quando o repasse de comissão for automatizado) e taxa menor que a do Mercado Pago em Pix.

**Alternativa descartada:** Mercado Pago — mais conhecido pelo consumidor, mas sem vantagem operacional para o nosso caso.

---

## ADR-004 · Chat com caixa de entrada unificada (app + WhatsApp)
**Data:** 2026-08-04 · **Status:** aceita · **Entra na Fase 3, preparação na Fase 1**

O chat do app e as mensagens do WhatsApp chegam à mesma caixa de entrada da receção, via WhatsApp Cloud API oficial.

**Motivo:** a receção não pode operar em dois ecrãs. Conversa solta no WhatsApp pessoal é perda de histórico e risco de RGPD.

**Consequência com prazo:** a verificação da conta no Meta Business e a aprovação dos templates levam cerca de uma semana. **Iniciar esse processo já na Fase 0**, senão ele vira gargalo da Fase 1 (lembretes automáticos dependem de template aprovado).

---

## ADR-005 · npm workspaces em vez de pnpm
**Data:** 2026-08-04 · **Status:** aceita

Monorepo com workspaces nativos do npm.

**Motivo:** o ambiente já tem npm 11 e Node 24; evita mais uma ferramenta na máquina e no CI. Se o monorepo crescer a ponto de o install incomodar, migrar para pnpm é trivial.

---

## ADR-006 · Drizzle ORM
**Data:** 2026-08-04 · **Status:** aceita

**Motivo:** o motor de disponibilidade exige SQL escrito à mão com `tstzrange` e `btree_gist`, algo que o Prisma não expressa bem. Drizzle é SQL-first, totalmente tipado e não atrapalha quando precisamos descer ao SQL.

---

## ADR-007 · Regra de negócio isolada em `packages/core`
**Data:** 2026-08-04 · **Status:** aceita

Disponibilidade, precificação, comissão, consumo de pacote e regras de agendamento vivem num pacote puro, sem dependência de Next, de HTTP ou do ORM.

**Motivo:** é o que permite testar exaustivamente a parte do sistema onde erro custa dinheiro e confiança do cliente. Os testes do motor de disponibilidade são escritos antes da implementação.

---

## ADR-008 · Produto primeiro com dados fictícios; onboarding e WhatsApp por último
**Data:** 2026-08-04 · **Status:** aceita · **Revoga a ordem de fases do ADR-002 e do ADR-004**

O sistema é um **produto para vender a clientes**, não uma ferramenta para um único estúdio. Muda a ordem de construção:

1. Um estúdio fictício completo entra por seed. Nada de esperar dado real para poder ver ecrã.
2. Constrói-se a aplicação inteira em cima dele — agendamento, agenda da receção, registos, ficha do cliente, comanda, caixa e comissão.
3. **Depois** de o produto estar de pé, constrói-se o onboarding: o wizard que um cliente novo usa para colocar os dados dele.
4. **Por último** o WhatsApp e as notificações.

**Motivo:** decisão do dono do produto. O produto precisa de ser demonstrável antes de ser vendido, e onboarding só faz sentido quando existe um sistema para dentro do qual carregar dados. Empurrar as notificações para o fim é deliberado: é a parte que depende de aprovação externa da Meta e de infraestrutura de fila, e travar o desenvolvimento nela seria trocar progresso visível por burocracia.

**Consequências:**
- **A verificação Meta Business sai do caminho crítico.** Desaparece da Fase 0. Só volta a importar quando o WhatsApp for construído — mas continua a levar ~1 semana, portanto precisa de ser aberta com essa antecedência antes daquela etapa. Não é para esquecer, é para lembrar na hora certa.
- Os CSVs em `dados/` deixam de ser pré-requisito. Passam a ser **material de referência do formato de importação** — o onboarding vai ler exatamente esse formato.
- A comanda e o caixa deixam de ser "Fase 2 depois do piloto" (ADR-002) e entram na construção contínua do produto, porque um sistema sem fecho de caixa não é vendável.
- O seed passa a ser infraestrutura de primeira classe: é o ambiente de demonstração comercial e a base dos testes de integração. Tem de ser realista, não três linhas de exemplo.

---

## ADR-009 · Banco no Supabase, site no Railway, tudo na Europa
**Data:** 2026-08-14 · **Status:** aceita · **Revoga do ADR-001 apenas a parte de infraestrutura de banco**

O PostgreSQL sai do Railway e passa a ser um projeto Supabase (PG17, região Frankfurt, plano Free). O site Next.js continua no Railway, e **muda de San Jose para Amesterdão**.

O Supabase entra aqui **como Postgres gerido, não como plataforma**. Sem RLS, sem Supabase Auth, sem `supabase-js`. As permissões continuam em `server/auth/permissoes.ts`, em TypeScript, testáveis fora do banco.

**Motivo:** operação. O trabalho de inspecionar e corrigir o banco hoje passa por escrever script temporário, porque o Postgres do Railway não tem endereço público — só existe dentro da rede privada. Com o Supabase há painel, editor de SQL e acesso por ferramenta. É ganho de velocidade de manutenção, não de arquitetura.

**Por que a região muda junto.** O `web` estava em San Jose e as clientes estão no Porto: cada visita já atravessava o Atlântico. Deixar o banco na Europa com o site na Califórnia somaria uma travessia **por query** — as páginas são todas `force-dynamic` e várias fazem quatro ou cinco. Mover as duas peças para a Europa é o que faz a migração sair mais rápida do que o estado anterior, em vez de apenas menos lenta do que a alternativa má.

**O argumento do ADR-001 que continua de pé:** regra multi-unidade × multi-papel não vai para RLS. Ele descartava o Supabase por causa disso, e isso não mudou — o que mudou é que dá para usar o Postgres do Supabase sem usar o RLS dele.

**Consequências:**
- **Duas URLs, não uma — e as duas no pooler de sessão (5432).** `DATABASE_URL` como o papel `app_web`, que só faz DML, para o site; `DIRECT_URL` como o papel dono, para migration, constraints e seed. Diferem no papel, não na porta. Nunca o pooler de transação (6543) para o site, por mais que a Supabase o recomende para aplicações web: ele engole consultas encavalitadas e o `/agendar` deixa de responder — medido a 2026-08-18, ver o comentário em `packages/db/src/index.ts`. Nunca o endereço "Direct connection": é IPv6-only e a saída do Railway é IPv4.
- **O banco ganha superfície pública.** Antes era inalcançável fora da rede do Railway. Compensação: o site deixa de se ligar como dono do banco e passa a usar um papel só com DML — se houver injeção de SQL em algum canto, ela não derruba tabela. É uma melhoria que não existia antes e que a migração paga.
- **Plano Free significa que o backup próprio deixa de ser redundância e passa a ser a única rede.** O `ops/backup` continua, repontado para o Supabase, e a prova semanal de restore passa a importar mais do que importava, não menos. O Free também suspende após 7 dias sem tráfego — o salão em funcionamento não chega lá, mas é uma condição a monitorizar, não uma garantia.
- **Latência sobe.** De ~0,5 ms na rede privada para dezenas de ms entre fornecedores, mesmo com as duas peças na Europa. Multiplica por query. Se algum ecrã ficar lento, a causa provável é número de queries por página, e a correção é agrupar consulta — não voltar atrás.
- **O rollback tinha prazo, e o prazo passou.** O Postgres do Railway ficou de pé e intocado enquanto a migração assentava, e foi apagado a seguir. Voltar atrás já não é repor duas variáveis: é restaurar um backup, e a escrita feita no Supabase desde o corte é a agenda real do salão. A rede que sobra é a de `ops/backup`, provada todas as noites.

---

## ADR-010 · Sem cobrança online: o Asaas e o Pix saem do plano
**Data:** 2026-08-14 · **Status:** aceita · **Revoga o ADR-003 por inteiro**

O sinal antecipado e o link de pagamento deixam de estar previstos pelo Asaas, e **nenhum gateway entra no lugar por agora**. O dinheiro continua a ser recebido ao balcão e lançado na comanda, que é como o salão já trabalha.

**Motivo:** o ADR-003 foi escrito a imaginar um salão no Brasil. O cliente real está em Valongo e na Maia, distrito do Porto. O Asaas é um adquirente brasileiro e o Pix é um sistema de pagamentos do banco central do Brasil — não existe em Portugal, nem do lado de quem cobra nem do lado de quem paga. As duas metades do ADR-003 caem juntas, e não caem por preço nem por qualidade: caem por geografia. Escolher hoje o substituto europeu seria decidir sem necessidade, porque nenhum ecrã do sistema cobra dinheiro à distância e nada no salão está à espera disso.

**Consequências:**

- **O sinal continua modelado e não cobrado.** `services.requires_deposit`, `deposit_type` e `deposit_value`, e `appointments.deposit_required`/`deposit_paid_at`, existem no schema e são gravados. Nenhum deles fala com um banco: marcar um serviço como "exige sinal" só quer dizer que a receção sabe que tem de o pedir, e `deposit_paid_at` só se preenche quando alguém confirmar à mão. Isto é o estado real, não uma implementação por acabar.
- **A política de falta perde o único braço que a ADR-003 lhe dava.** Sem retenção de sinal, o que resta contra o não-comparecimento é `client_profiles.no_show_count` e a marca `requires_deposit` na ficha da cliente — informação para a receção decidir, não cobrança automática.
- **`pix` continua no enum `payment_method`, mas sai da lista do balcão.** Tirar do enum exige migração e não vale a pena: o valor tem de continuar a existir para as comandas antigas se lerem, e uma instalação brasileira volta a precisar dele. O que muda é quem escolhe — `metodosDoPais()` monta a lista a partir de `pais()`, e em Portugal o Pix não aparece. Estava, e ainda por cima **pré-selecionado na primeira linha**: quem fechasse a comanda sem abrir o seletor registava todos os dias um pagamento que não aconteceu, e o fecho do caixa deixava de bater com a gaveta. Agora nada vem escolhido de origem.
- **Quando a cobrança à distância voltar a fazer sentido, escreve-se um ADR novo.** Não é reabrir o ADR-003 com outro nome no lugar do Asaas: a pergunta muda com o país, e a resposta tem de sair de fornecedores que operem em euros e na zona SEPA.

---

## ADR-011 · Subir as dependências vulneráveis, mas ficar no Next 15
**Data:** 2026-08-14 · **Status:** aceita

`npm audit` acusava treze avisos, um deles **crítico**. Subiram quatro pacotes e a lista caiu para quatro avisos, todos sem correção disponível abaixo de uma mudança maior:

| Pacote | De | Para | O que fecha |
| --- | --- | --- | --- |
| `drizzle-orm` | 0.38.3 | 0.45.2 | **injeção de SQL** por identificador mal escapado (alta) |
| `vitest` | 2.1.8 | 4.1.10 | leitura e execução de ficheiro arbitrário pelo servidor da UI (crítica), e o `vite` vulnerável que vinha junto (alta) |
| `next` | 15.1.3 | 15.5.23 | correções da própria framework acumuladas em cinco menores |
| `drizzle-kit` | 0.30.1 | 0.31.10 | o que dava para fechar da cadeia do `esbuild` |

O `drizzle-orm` era o que importava. Ele é o caminho de **toda** a leitura e escrita do sistema, e a falha estava no escape de identificadores — exatamente o que um ORM existe para garantir.

**O que fica por fechar, e porquê.** As três primeiras vêm dentro do `next` e do `drizzle-kit`, que as fixam em versão exata; um `overrides` no `package.json` não pega nelas — foi tentado e o npm não o aplica a dependência fixada por um pacote do espaço de trabalho.

- **`postcss` 8.4.31 dentro do `next`** (alta). As falhas são de XSS e de leitura de ficheiro ao processar CSS de origem desconhecida. O único CSS que passa por aqui é o nosso, em tempo de build. Exposição real: nenhuma.
- **`sharp` 0.34.5 dentro do `next`** (alta). Herda CVEs do `libvips`. Esta corre, sim, em produção: é o que o `next/image` usa para redimensionar as fotografias. Para a explorar é preciso conseguir enviar uma imagem deformada, e enviar imagem exige sessão de gestão — o atacante teria de ser já alguém da equipa. É a única das quatro com superfície a sério, e é o argumento a pesar quando se decidir o Next 16.
- **`esbuild` dentro do `drizzle-kit`** (moderada). A falha é do servidor de desenvolvimento do `esbuild`, que este projeto nunca levanta: o `drizzle-kit` só corre em linha de comandos, para gerar e aplicar migrations. Não vai para produção.

**Porque não o Next 16.** É a única correção para as duas primeiras, e é uma versão maior — muda APIs, tira o `next lint` e obriga a revalidar o produto inteiro. Fazê-lo na véspera de pôr o primeiro cliente a trabalhar troca um risco teórico por um risco real. Fica marcado no `docs/ROADMAP.md` para logo depois do arranque, e não mais tarde do que isso.

---

## ADR-012 · A prova do restore corre num Postgres efémero, não no banco vivo
**Data:** 2026-08-14 · **Status:** aceita

A verificação semanal do backup (`ops/backup/verificar.sh`) deixa de se ligar ao servidor de produção como administrador para criar um banco ao lado (`create database restore_check`). Passa a levantar um Postgres próprio dentro do contentor do cron — `initdb` numa pasta em `/tmp`, sem TCP, a atender num socket de ficheiro — e a restaurar aí. Ele morre com a execução.

**O gatilho foi o ADR-009**, mas não é o motivo. Com o banco no Supabase o desenho antigo não tinha como correr: o papel da aplicação não cria bases, e o pooler amarra a ligação a uma base só — toda a string termina em `/postgres`. Isso obrigou a olhar para o script, e o que se viu foi pior do que a incompatibilidade.

**O motivo é que a prova nunca devia ter tocado em produção.** Ela existe para responder a uma pergunta sobre um ficheiro no bucket: *este ficheiro volta a ser um banco?* Nada nessa pergunta precisa do banco vivo. O desenho antigo pedia credencial de administrador do servidor da cliente, e criava e destruía bases ao lado dos dados reais dela, uma vez por semana, de madrugada, sem ninguém a ver — para provar uma coisa que se prova sozinha noutro sítio. O risco não era teórico: era um `create`/`drop` recorrente com privilégio máximo, no único sítio onde um engano não tem volta.

**Consequências:**
- **O serviço de backup deixa de precisar de papel privilegiado.** A `DATABASE_URL` dele serve só ao `pg_dump`. Se um dia se quiser um papel de leitura para o dump, nada no `verificar.sh` se opõe.
- **A prova ficou mais forte, não mais fraca.** O destino é um Postgres virgem, portanto o restore não se apoia em nada que já estivesse lá — extensão, tipo, papel. É o cenário do dia do resgate, que é o cenário que interessa.
- **A imagem `postgres:18-alpine` passa a ser exigida por inteiro.** Era escolhida pelo `pg_dump`; agora o servidor que ela traz também é usado. Trocá-la por um cliente solto parte a verificação — está escrito no `Dockerfile`.
- **O `restore_check` ainda existe, e agora é mesmo descartável.** O nome continua fixo no código, sem passar por variável de ambiente: nada configurável decide onde este script escreve.
- **Custa alguns segundos de CPU e algum espaço em `/tmp` por semana.** `fsync` desligado no efémero paga a maior parte disso. Um contentor de cron que morre a seguir não tem o que proteger de uma falha de energia.

**Provado a 14 de agosto de 2026.** O primeiro ciclo completo contra o Supabase saiu `BACKUP OK … (52.0K)`, `restore: 41 tabelas, 2 travas de exclusão`, `RESTORE OK`, e repetiu-se sem alteração nas três noites seguintes. O serviço em produção ficou em `VERIFICAR=sempre`, não no `semanal` do padrão — decisão de operação, porque nas primeiras semanas de um banco novo a prova diária custa segundos e responde um dia mais cedo. O que este script **não** prova é que o dump veio do banco certo: para isso serve o tamanho do ficheiro, e está registado em `ops/backup/README.md`.

**O linter passou a existir.** Havia nove `// eslint-disable-next-line` no código a pedir dispensa a um ESLint que ninguém tinha instalado — comentário que não desliga nada e faz quem lê supor uma regra que não existe. Agora existe: `npm run lint`, com `next/core-web-vitals` e `no-console` (ver `apps/web/eslint.config.mjs`). Apanhou logo cinco erros a sério, incluindo dois `<a>` onde devia estar `<Link>`.

---

## ADR-013 · Comissão sai do produto
**Data:** 2026-08-18 · **Status:** supersedida pelo ADR-018

As tabelas `commission_rules` e `commission_entries`, o ecrã `/admin/comissoes`, o cálculo em `packages/core/src/commission/` e o crédito no fecho da comanda são removidos. Não escondidos do menu: removidos, código, testes e schema.

**O motivo é da dona, não técnico.** O salão paga a equipa por outra via e nunca usou o ecrã. O que ficava era uma frente inteira — regra com precedência, entrada congelada por item, estado de pagamento, rateio de desconto — a ser mantida, testada e explicada em cada demonstração, para uma pergunta que ninguém faz. A pesquisa de mercado dizia que comissão é o coração do produto dos concorrentes (ver `docs/PESQUISA.md`); dizia-o sobre redes grandes com profissional parceiro e nota fiscal por atendimento, que não é este salão.

**Custou zero em dados.** Produção tinha zero regras e zero entradas — o ecrã nunca foi usado. Não há histórico para exportar nem migração de dados a fazer, só o `DROP` das duas tabelas e do enum `commission_status`.

**Consequências:**
- **O fecho da comanda encolheu para o que é.** Confere o total, aplica o desconto, regista o pagamento e tranca. Deixou de ler regra, de ratear desconto por item e de escrever uma segunda tabela dentro da mesma transação.
- **`packages/core` perdeu a única frente sem uso.** Ficam disponibilidade, preço, fuso, csv e segurança — todas com ecrã vivo por cima.
- **O painel da dona ficou de uma coluna.** A métrica "Comissões" e o cartão "A pagar" saíram; o que resta é receita, marcações e ocupação.
- **Voltar atrás é reconstruir.** Não fica nada dormente no schema à espera. Se um dia a regra de pagamento da equipa mudar, desenha-se de novo a partir do que o salão fizer nessa altura — que era, de resto, o que estava errado nesta: foi desenhada a partir do que os concorrentes fazem.

---

## ADR-014 · A ficha de serviço fica com o que o salão sabe responder
**Data:** 2026-08-18 · **Status:** aceita

O formulário de `/admin/servicos/[id]` perde a secção *Regras* (avaliação prévia, ficha de anamnese, sinal e o seu tipo e valor), perde o intervalo de processos (`processing_min`, `finish_min`) e as folgas antes e depois, e perde *Recursos exigidos*. O ecrã `/admin/recursos` sai por inteiro, com o `server/admin/resources.ts` e o `dados/07-recursos.csv`. Fica: nome, descrição, categoria, preço, uma duração, foto, activo e visível na marcação online.

**O motivo é da reunião: "remover regras / remover intervalo de processos / retirar recursos exigidos".** A leitura por trás disso é que a ficha pedia à rececionista sete decisões de modelação para cadastrar um corte de cabelo. Cada campo era uma pergunta que o salão não sabe responder no momento de criar o serviço — e a resposta em branco era sempre a certa. Um formulário onde o valor por omissão é o único valor usado não é configuração, é ruído.

**Duas coisas ficaram de propósito.** *Visível na marcação online* sobreviveu, mudada de secção para junto de *Serviço activo*: sem ela, um serviço só de recepção passaria calado para o ecrã da cliente, que é um erro que o salão paga. E o motor de disponibilidade em `packages/core` mantém intactos o `processing`, as folgas e a reserva de recurso — são o mesmo caminho testado que monta o bloco da agenda, e arrancá-lo era uma reescrita que ninguém pediu.

**Consequências:**
- **As colunas continuam no schema, agora sempre no valor por omissão.** `processing_min`, `finish_min`, `buffer_*_min` a zero; `requires_*` a falso; `deposit_*` nulo. Não há `DROP COLUMN` — o dia em que um destes voltar a fazer sentido é o dia de repor o campo no formulário, não de migrar dados.
- **`service_resource_requirements` fica sem quem lhe escreva.** A tabela e a leitura no motor ficam; sem linhas, o motor nunca prende recurso nenhum. É código morto correcto, não código partido.
- **O ecrã da cliente deixou de anunciar o que já não se liga.** Saíram as etiquetas "mediante avaliação", "exige ficha de anamnese" e o rótulo do sinal — um aviso sobre uma regra impossível de activar é pior do que aviso nenhum.
- **A barra do admin encolheu para três separadores e perdeu os grupos.** *Unidades*, *Serviços*, *Equipa*. Dois grupos com um e dois itens eram cabeçalho a mais para navegação a menos.
- **A importação passa a oito ficheiros.** `dados/07-recursos.csv` sai. A ordem de carregamento reenumera, os nomes dos ficheiros não — `08-precos-excecoes.csv` continua a chamar-se assim, que é como está escrito em quem o lê.

---

## ADR-015 · Fechar a agenda tem duas metades: a loja e a pessoa
**Data:** 2026-08-18 · **Status:** aceita

A dona pode não abrir num dia, ou abrir só até certa hora — e o mesmo vale para uma profissional em particular. São quatro casos (loja e pessoa × dia inteiro e horário reduzido), e eles caem em duas tabelas diferentes: `unit_exceptions` fecha a casa, `staff_time_off` tira a pessoa.

**Metade já existia e metade estava por ligar.** As exceções da unidade tinham tabela, leitura no motor e ecrã (`/admin/unidades/[id]`, secção *Exceções*). O `staff_time_off` tinha tabela e leitura no motor — e nenhum escritor: o motor descontava ausências desde o primeiro dia contra linhas que nenhum ecrã sabia criar. Não faltava capacidade, faltava porta. É por isso que isto foi um ecrã e não uma frente: a secção *Ausências* na ficha do profissional, e o motor não mudou uma linha.

**Só dois dos seis tipos são escritos.** `day_off` para o dia inteiro, `block` para um pedaço dele. `vacation`, `lunch`, `training` e `sick_leave` ficam no enum sem campo que os peça: obrigariam a rececionista a classificar uma ausência antes de a marcar, e o que o salão quer dizer cabe no *Motivo*, que é texto livre. O dia inteiro vai da meia-noite à meia-noite seguinte — uma ausência que acabasse às 23:59 deixava um minuto de agenda aberto na ponta do dia.

**Consequências:**
- **A ausência vale na rede toda: o `unit_id` fica nulo.** É o que o motor já lia (`if (row.unitId && row.unitId !== unit.id) continue`). Uma ausência por loja continuaria a oferecer a pessoa na outra loja no mesmo dia, e quem não vem não vem a lado nenhum.
- **O fuso é o do país, não o da unidade.** Sem unidade não há de quem herdar o relógio. Enquanto as lojas forem todas portuguesas dá no mesmo; no dia em que não forem, o sítio de arrumar é `marcarAusencia`, não catorze ecrãs.
- **O que já estava marcado continua na agenda.** Fechar o dia tira-o da marcação online; não cancela nada. Está escrito no ecrã, porque avisar a cliente é decisão de uma pessoa e não de uma caixa de seleção.
- **A lista mostra de hoje para a frente, e o campo de data tem `min`.** Antes do `min`, marcar uma ausência no passado gravava e desaparecia no mesmo instante — a lista não a mostrava.
- **Apagar uma ausência exige o par `id` + `staff_id`.** O `DELETE` filtra pelos dois: um `id` forjado no formulário não apaga a ausência de ninguém.

---

## ADR-016 · "Todas as lojas" é um sítio, e não a primeira loja da lista
**Data:** 2026-08-18 · **Status:** aceita

`/agenda`, `/caixa` e `/avisos` sem loja no endereço passam a ser ecrãs de verdade, com as duas lojas lado a lado. Eram reencaminhamentos para a primeira unidade visível da pessoa. E o seletor de loja da barra deixa de ser um `<select>` escuro sobre a faixa escura: é um comutador com as lojas à vista e mais uma posição, *Todas*, que leva a esses ecrãs.

**São duas queixas da reunião a resolverem-se uma à outra.** Uma foi "melhorar visibilidade de switch, nova opção «todos»". A outra foi "às vezes ao clicar em voltar a tela buga agenda" — e a segunda era um sintoma da primeira. Quem estava na Maia, no dia 27, e carregava numa seta de voltar aterrava em Valongo, hoje: o `← unidades` prometia um ecrã de unidades que não existia, e o reencaminhamento escolhia a loja por ele. Havia três dessas setas (agenda, caixa, avisos); a da agenda já tinha saído, as outras duas saíram agora, e a promessa passou a ter para onde levar.

**A vista não é um posto de trabalho.** Mostra o dia das duas agendas, o saldo das duas gavetas e quem falta avisar nas duas filas — e mais nada. Não há grade de cadeiras (uma grade que misturasse as cadeiras das duas lojas numa coluna desenharia um salão que não existe), não há encaixe, não há abrir nem fechar caixa. Agir é entrar numa loja, e cada linha destas telas é a porta para lá.

**Consequências:**
- **A escolha de loja segue a pessoa entre secções, e "Todas" também.** Quem vê as duas agendas e carrega em Caixa vê as duas gavetas. É a mesma regra de sempre — a barra leva o slug consigo —, agora com a ausência de slug a valer como escolha.
- **A consulta viaja com a troca, menos `sel`.** Quem está no dia 27 da Maia continua no dia 27 ao passar para Valongo; o atendimento aberto na ficha lateral é de lá e não existe cá. Foi o que obrigou o seletor a ler `useSearchParams`, e por isso ele tem fronteira de suspensão própria — para que o que fica em branco por um instante seja o seletor e não a navegação inteira.
- **Com uma loja só, o reencaminhamento fica.** "Todas" de uma seria a mesma agenda com um cabeçalho a mais, e o seletor nem aparece. É o caso da profissional de uma loja.
- **A data é uma só para as duas lojas.** É um dia de parede, e a rede está toda no mesmo país. O sítio de partir isto, no dia em que houver loja noutro fuso, é o `hoje` de `/agenda/page.tsx`.
- **Três coisas duplicadas passaram a uma:** o navegador de dia (`components/agenda/navegador-de-dia.tsx`), o conjunto de estados cancelados (`CANCELADOS`, em `server/scheduling/queries.ts`) e o recorte da agenda da profissional (`soDaProfissional`, ao lado dele). Encaixe e remarcação mantêm navegador próprio: ali não se anda no ecrã, anda-se dentro de um formulário a meio.
- **A pílula de estado do caixa saiu da tela da loja para `components/caixa/estado.tsx`.** Duas telas dizem-no agora, e um estado desenhado de duas maneiras é um estado que se lê devagar.

---

## ADR-017 · A montra é um sítio com corredores, não duas páginas soltas
**Data:** 2026-08-18 · **Status:** aceita

O lado público passa a ter cabeçalho e rodapé próprios, partilhados por todas as telas de montra. O cabeçalho leva as casas todas e o botão de marcar; o rodapé leva a conta da cliente, o Instagram e a porta da equipa. E `/loja` deixa de reencaminhar: é o painel das duas casas.

**O sistema não era navegável por si próprio.** A montra de Valongo não sabia que a Maia existia — para ver a outra casa era preciso escrever o endereço à mão ou voltar ao Instagram. `/loja` sem nome de casa atirava para `/agendar`, ou seja, quem chegava para *ver* o salão aterrava dentro de um formulário de três passos com uma barra de progresso por cima: a resposta à pergunta "que salão é este?" era "passo 1 de 3". E a área da equipa só se alcançava decorando `/entrar`. Foi a queixa da reunião, dita por outras palavras: cada tela vivia num endereço que alguém tinha de saber de cor.

**Ver e marcar são duas intenções, e por isso são duas portas.** No painel, cada casa tem a fotografia inteira a levar à montra dela e, por baixo, um link para a marcação dessa casa e o telefone. `/agendar` continua a escolher casa e continua a existir: a diferença é o que a pessoa já decidiu quando lá chega. Ali já decidiu marcar; aqui ainda não.

**Consequências:**
- **A porta da equipa está no rodapé da montra, à vista.** É a única frase da página escrita para quem não é cliente; quem a lê percebe que não é para si, e quem a procura encontra-a onde toda a gente a põe. Escondê-la de vez era obrigar a decorar `/entrar` — exatamente o defeito que este ADR fecha. Continua a ser uma porta com fechadura: quem carrega sem sessão bate em `/entrar`, e é `/entrar` que decide.
- **O logótipo da montra leva a `/loja`, e nunca a `/`.** `/` é a pauta do dia da equipa; para a cliente seria um pedido de palavra-passe no sítio onde ela esperava a casa da marca.
- **A casa aberta leva régua de bronze no cabeçalho** — a mesma marca de secção activa da barra da equipa, porque é o mesmo gesto: dizer onde se está sem gritar.
- **`/marcar` existe e reencaminha para `/agendar`.** É a palavra que uma pessoa de cá escreve; o funil chama-se `/agendar` porque foi assim que o código o baptizou, e mudar-lhe o nome partia todos os links já partilhados. Fica fora do sitemap: duas entradas para o mesmo destino é o que faz um motor de busca escolher qual delas mostrar.
- **Para o Instagram são dois links, e não um.** Na bio, `/loja` — quem chega de um perfil quer ver a casa antes de escolher hora. Na chamada directa (o botão do story, o cartaz), `/marcar`.
- **O painel só existe com mais de uma casa.** Com uma, `/loja` reencaminha para ela: escolher entre um é ler o nome dele duas vezes. Mesma régua do "Todas" da operação (ADR-016).
- **O rodapé só mostra a conta da cliente quando há por onde mandar o código.** Mesma regra de `/conta/entrar`: um link que não abre é pior do que nenhum.

---

## ADR-018 · A comissão volta ao produto
**Data:** 2026-08-19 · **Status:** aceita · **Supersede:** ADR-013

As tabelas `commission_rules` e `commission_entries`, o enum `commission_status`, o cálculo em `packages/core/src/commission/`, o ecrã `/admin/comissoes` e o crédito no fecho da comanda voltam, no desenho que tinham em `f78af55` — o commit anterior à remoção.

**O motivo é o mesmo do ADR-013, ao contrário: é do dono do produto, não técnico.** No dia seguinte ao de a mandar sair, e depois de mostrar o sistema à dona do salão, ele pediu-a de volta. O ADR-013 dizia "voltar atrás é reconstruir", e era verdade: nada ficou dormente no schema. Reconstruir, aqui, foi recuperar a versão do git — o desenho não mudou porque não havia queixa nenhuma sobre ele, só sobre o facto de ninguém o usar.

**Não se recupera o que não existe.** As entradas antigas foram dropadas em produção e não há backfill: a comissão conta a partir da migração `0008`, e o histórico anterior fica sem apuramento. Produção tinha zero regras — a dona recadastra as percentagens em `/admin/comissoes`, com `dados/09-comissoes.csv` a servir de folha de recolha.

**Consequências:**
- **O fecho da comanda volta a escrever duas tabelas na mesma transação.** Confere o total, aplica o desconto, regista o pagamento, tranca — e gera uma entrada por item, com percentagem e base congeladas. Comissão gerada nunca se recalcula sobre o histórico: mudar a regra hoje não reescreve o que já foi pago.
- **Só percentagem entra.** O `09-comissoes.csv` descreve um modelo mais rico — valor fixo por aplicação, dedução do custo do produto, regra por categoria — que nunca teve coluna onde pousar. Continua a não ter. Quem preencher a coluna `valor_fixo` está a responder a uma pergunta que o sistema não faz.
- **O ecrã é da dona, e só dela.** `/admin/comissoes` é `requireRede`, como as unidades e o catálogo: mexer numa percentagem muda o que a rede inteira paga. A profissional não vê o extrato dela — é o passo seguinte, e ainda não foi pedido.
- **O painel da dona ganha a coluna de volta, noutro sítio.** O apuramento por pessoa vive em `/`, junto da faturação de cada uma, e não numa tela à parte que ninguém abre por si. Foi essa a queixa original.
---

## ADR-019 · A língua é da leitora; o país é da casa
**Data:** 2026-08-19 · **Status:** aceita

A superfície da cliente — montra, funil de marcação, conta e o e-mail do código de acesso — passa a existir em português, inglês e espanhol. A gestão não. A escolha vive num cookie (`idioma`), lida no servidor por `lib/idioma.ts`, e o texto vem de três dicionários em `apps/web/src/i18n/` amarrados pelo mesmo tipo.

**O eixo é novo, e não é o `pais()`.** `pais()` diz onde o salão fatura: moeda, fuso, formato de telemóvel, métodos de pagamento. É constante — o mesmo salão não opera em dois países. A língua muda de visita para visita, e de pessoa para pessoa dentro da mesma visita. Enfiar as duas coisas na mesma constante daria "preço em libras porque a página está em inglês", que é o erro que se quer impossível de escrever.

**Sem prefixo de URL e sem middleware**, por três razões que se somam: o funil carrega o estado em `searchParams` (`s`, `d`, `p`, `t`) e duplicá-lo num segmento de caminho multiplicava as rotas por três; `typedRoutes` obrigaria a declarar cada uma à mão; e as páginas da superfície da cliente já são todas `force-dynamic`, portanto ler um cookie não estraga cache nenhuma. Contra: uma URL por página.

**Consequências:**
- **O Google indexa este site em português, e mais nada.** Sem `hreflang` — `alternates` a apontar para o mesmo endereço em três línguas seria mentir ao motor de busca, e quem partilha um link partilha-o em português. Limitação declarada no PRODUCT, não esquecimento.
- **O conteúdo que está no banco fica em português.** Nome de serviço, categoria, descrição, texto alternativo, bio. Traduzi-los é coluna por língua em cada campo mais um segundo ecrã de edição para a dona, e isso paga-se quando houver cliente a tropeçar, não antes. Está no ROADMAP.
- **A paridade é do compilador, não da disciplina.** `Dicionario = typeof pt`: uma chave nova em português não compila até existir em inglês e espanhol. O que o tipo não vê — valor vazio, `{placeholder}` a mais numa língua — vê-o `i18n/dicionario.test.ts`.
- **A língua da marcação sobrevive à visita.** Fica em `client_profiles.preferences.idioma`, e é nela que sai a confirmação de WhatsApp dias depois, do telemóvel de outra pessoa.
- **A equipa fica em português, de propósito.** Traduzir a oficina era triplicar texto que ninguém pediu, e cada ecrã de gestão que nascesse depois teria de nascer três vezes.

---

## ADR-020 · A confirmação é dever de quem atende
**Data:** 2026-08-19 · **Status:** aceita

Cada profissional passa a ter, na sua própria marcação em `/agenda`, o botão que abre o WhatsApp da cliente com a confirmação escrita. A dona vê na grelha um ponto em quem já foi avisada. `/avisos` continua a ser da gestão — não se abre ao profissional.

**O dever mudou de sítio porque o trabalho já estava lá.** Confirmar era tarefa da receção, numa fila só, para as marcações todas da loja. Quem sabe se aquela cliente vem é quem a vai atender, e é ela que já tem a agenda aberta entre dois atendimentos. Dar-lhe `/avisos` inteiro seria dar-lhe a fila das colegas; o botão na marcação dela dá-lhe exactamente o seu pedaço, com o mesmo gate de permissão que já a deixa carregar em "cheguei, comecei, terminei".

**Consequências:**
- **Enviar não confirma.** O botão diz "Enviar confirmação", nunca "Confirmar" — há um botão de estado a dois centímetros dele. Mensagem enviada é uma linha em `notification_logs`; cliente confirmada é o estado da marcação. Confundi-los é a agenda passar a mentir sobre quem respondeu.
- **Os dois ecrãs partilham o anti-duplicado.** É a mesma linha de registo que a fila de `/avisos` consulta, portanto confirmar na agenda tira da fila e vice-versa, sem código a coordenar os dois.
- **A fila de `/avisos` cresceu.** A rotina de confirmação deixou de filtrar por marcações feitas pelo site: balcão, telefone e walk-in também precisam de ser confirmados, e escondê-los da fila era a dona não ver metade do que falta.
- **O indicador é um ponto, não um sexto estado.** A escala de tinta da grelha está cheia e confirmação é um eixo diferente do estado — está em DESIGN §8.
- **Quem enviou vive no `payload` jsonb, sem índice.** Serve para uma consulta pontual quando alguém perguntar; não serve para um relatório mensal de quem cumpriu o dever. Se essa pergunta se fizer a sério, é coluna e é migração.
---

## ADR-021 · Quem chega não monta ambiente nenhum
**Data:** 2026-08-19 · **Status:** aceita

O arranque passa a ser um comando — `npm run preparar` (`scripts/preparar.mjs`) — e, para
quem abre o repositório no GitHub, nem isso: o `.devcontainer/` monta a máquina, o banco, o
schema, o salão de demonstração e o servidor sozinho.

**O que existia era uma sequência de seis comandos por uma ordem que não se adivinha**, e
cada um falha de maneira diferente se o anterior não tiver corrido: a migração morre contra
um Postgres que ainda está a arrancar, o seed morre sem `.env`, e o `next dev` arranca bem e
só se parte na primeira consulta. Documentar a ordem resolve para quem lê o documento todo.
Um script resolve para toda a gente.

**O guarda-freio mudou de sítio, e é a parte que interessa.** «Nunca correr o seed contra o
banco do salão» era uma linha num documento — e o seed começa por esvaziar todas as tabelas.
Agora é código: o script lê o anfitrião da `DATABASE_URL` e, se não for `localhost`,
`127.0.0.1` ou o contentor `banco`, pára antes de migrar ou semear e diz porquê. A trava de
dentro do banco (`deployment_env`) continua onde estava; esta é anterior, e não precisa de
ligação nenhuma para agir.

**O Codespace é o mesmo script, com o ambiente por cima.** `.devcontainer/docker-compose.yml`
acrescenta um contentor de trabalho ao lado do Postgres que já estava no compose da raiz —
não duplica o banco. `depends_on: service_healthy` é o que garante que a migração não corre
contra um Postgres a meio do arranque. O `.env` do contentor nasce do `.env.example` com o
anfitrião trocado para `banco`, porque lá dentro `localhost` é o contentor de trabalho e não
o do Postgres.

**Consequências:**
- **Prettier não entra na lista de extensões**, de propósito e com comentário no ficheiro: não
  há configuração dele aqui e o padrão desfaz o estilo do código todo. O editor do contentor
  arranca com `formatOnSave` desligado e o TypeScript do projecto, não o do editor.
- **O caminho de montagem é fixo** (`/workspaces/estudio`) e não o nome da pasta de quem
  clonou: a pasta local deste projecto chama-se «Salão de Beleza», e um espaço com um til no
  caminho rebenta em sítios que não falam do assunto.
- **A primeira conta continua a ser trabalho de quem chega.** O seed monta o salão, não quem
  entra nele — `/comecar` com o código `instalar-local`. É desenho, não esquecimento: conta é
  pessoa, e o seed não inventa pessoas.
- **Sem prebuilds do Codespaces.** A primeira abertura leva minutos porque instala tudo.
  Ligar prebuilds é configuração do repositório no GitHub, não código, e paga-se em minutos de
  Actions — decisão de quem gere a conta.

---

## ADR-022 · Quem diz quem é, prova-o
**Data:** 2026-08-19 · **Status:** aceita

Auditoria de segurança do sistema inteiro, com a montra já pública. O que se encontrou não foi
uma falha grande — foram duas afirmações que o código andava a aceitar sem prova, e três
lugares onde a defesa tinha buraco. Estão fechadas.

**O endereço de quem chega deixa de ser o que ele diz que é.** `clientIp()` lia a primeira
entrada do `x-forwarded-for`, e essa entrada é escrita por quem faz o pedido — um cabeçalho
inventado punha cada tentativa numa chave nova e os freios de volume (login da equipa, código
de acesso, marcação, instalação) passavam a não travar nada. A regra certa é ler a lista da
direita para a esquerda e ficar no primeiro endereço público: cada proxy pelo caminho
acrescenta à direita o que *observou*, portanto a cauda é a parte que ninguém do outro lado
consegue escrever. Vive em `@studio/core` (`security/ip.ts`), com testes, e não no `apps/web`
— é regra, não canalização. Vale sob os três comportamentos possíveis do proxy (substituir,
acrescentar um, acrescentar vários), porque não se confirmou qual é o da Railway e não se quis
ficar dependente disso.

**O e-mail de uma ficha que já existe passa a exigir sessão.** É o achado que mais assustou, e
o caminho era este: o e-mail de uma cliente é para onde vai o código que abre a conta dela; o
formulário de marcação é público; e o formulário público preenchia o e-mail de quem ainda não
tinha nenhum. Sabendo o telemóvel de alguém, marcava-se em nome dela com o endereço do
atacante, pedia-se o código, e entrava-se na conta — sem palavra-passe, sem aviso, e sem rasto
que se distinguisse de uma marcação normal. `findOrCreateClient` ganhou
`emailDeQuemTemSessao`, falso por omissão: a receção passa `true`, o funil público não passa
nada. **A permissão vem de quem chama, não do dado** — é o que faz o caminho seguro ser o
caminho por omissão, e o inseguro ter de se escrever à mão.

**Consequências:**
- **Fica um resto declarado:** o funil público continua a poder criar uma ficha *nova* com o
  telemóvel de uma pessoa e o e-mail de outra. Fechá-lo é pedir prova de identidade a quem
  ainda não é ninguém no sistema — ou seja, é acabar com a marcação sem conta, que é o produto.
  Não é exploração, é a definição de quem marca primeiro; e hoje nem isso, porque a área da
  cliente está fechada enquanto não houver canal de e-mail configurado.
- **Confirmar o código passou a ter freio por IP.** Era a única das cinco portas de
  autenticação sem um. As cinco tentativas que o banco conta são por código e morrem com ele;
  quem varre uma lista de telemóveis estreava cinco novas em cada número. E uma server action é
  um endereço por si: não é preciso o formulário para lhe bater. Acertar devolve o orçamento
  (`forgive`), para a cliente que se enganou duas vezes não ficar de castigo.
- **O limitador deixou de ser o próprio ataque.** Com dez mil chaves *vivas* — que é
  exactamente o dia em que ele tem de aguentar — a varredura corria a cada pedido, e o freio
  que devia poupar o servidor era o que o punha de joelhos. Agora varre no máximo de trinta em
  trinta segundos e, se ainda estiver cheio, despeja pela ordem de chegada.
- **Da CSP entram as quatro directivas que não precisam de nonce** — `base-uri`, `form-action`,
  `object-src` e o `frame-ancestors` que já lá estava. Elas não impedem um script injectado de
  existir; tiram-lhe o que fazer a seguir, que é o segundo tempo de qualquer XSS. O `script-src`
  continua pendente e o preço não mudou: nonce por pedido exige middleware, e middleware no App
  Router desliga a cache estática de tudo o que lhe passa por baixo.
- **`sharp` sobe à força para a 0.35** (`overrides` na raiz), fora das quatro CVE de libvips que
  a 0.34 herda — e é a nossa rota de imagem que lhe entrega ficheiro vindo de quem faz upload.
  O `postcss` aninhado do Next sobe pelo mesmo mecanismo. Detalhe que custou uma hora e fica
  escrito: **o npm ignora `overrides` novos sobre um `package-lock.json` que já existe** — diz
  "up to date" e não re-resolve. Só pegam com `package-lock.json` e `node_modules` apagados.
- **Fica `esbuild <=0.24.2` por baixo do `drizzle-kit`**, moderada. O npm só a resolve descendo
  o drizzle-kit uma major para trás, e a falha é do servidor de desenvolvimento do esbuild, que
  este repositório nunca levanta. Dívida declarada, no ROADMAP.
- **A sessão de trinta dias fica como está, e é decisão.** Num computador de balcão partilhado,
  trinta dias quer dizer que quem se senta a seguir está dentro da conta de quem se levantou. A
  troca é logins diários para a equipa toda, e essa é decisão da casa, não da auditoria — está
  no ROADMAP com o nome que tem.
