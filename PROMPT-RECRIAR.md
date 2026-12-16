# Prompt — recriar este sistema do zero

> Cola isto num assistente de programação. Descreve **como o sistema funciona** e **por que telas se
> anda**. Não descreve aparência nem tecnologia — essas escolhas ficam contigo.

---

Constrói uma aplicação web de **marcação online e gestão de um salão de beleza com mais do que uma
loja**. Não é um marketplace: é o sistema de uma rede só, com a marca dela. A cliente marca sozinha
pelo site; a equipa trabalha o dia inteiro dentro do sistema.

Existe uma rede (a organização) e dentro dela lojas (unidades). O catálogo de serviços e a equipa são
da rede; o horário, o preço e a agenda podem variar por loja.

---

## PARTE 1 — Lógica de funcionamento

### 1.1 Quem usa

Quatro degraus de acesso, do mais alto ao mais baixo:

1. **Suporte** — quem construiu o sistema. Não vive na base de dados: é uma lista de telefones numa
   variável de ambiente. Vê tudo, em todas as lojas.
2. **Dona** — escopo rede. Vê e mexe em tudo: as duas lojas, o catálogo, a equipa, as comissões, o
   dinheiro.
3. **Gerente de loja** — o mesmo que a dona, mas limitado às lojas onde tem o papel. Não vê o
   catálogo da rede nem as regras de comissão.
4. **Profissional** — vê só a agenda dela e as marcações onde é ela quem atende. Não vê caixa, nem
   clientes, nem gestão.

A **cliente** não é um degrau destes: entra por uma porta própria e só vê as marcações dela.

Regras que valem em todo o lado:

- Um papel guarda-se com uma loja associada; **sem loja associada significa "a rede toda"**.
- Quando alguém pede uma loja a que não tem acesso, o sistema responde **"não existe"**, nunca
  "acesso negado". Não se confirma a existência do que a pessoa não pode ver.
- A página inicial depende do papel: a profissional cai na agenda dela; toda a gente acima cai no
  painel do dia.

### 1.2 Catálogo, preço e duração

- **Serviço** pertence à rede, está numa categoria, tem preço-base, duração e folgas (buffer) antes e
  depois. Tem um interruptor de "marcável online" — quem precisa de ver a cliente antes de marcar
  desliga-o, e o serviço deixa de aparecer no funil sem deixar de existir no balcão.
- **Exceção de preço/duração**: uma tabela à parte permite um preço diferente por loja, por
  profissional, ou pela combinação das duas. Precedência do mais específico para o mais genérico:
  **profissional + loja → profissional → loja → preço-base**.
- **Habilidades**: uma matriz diz que profissional executa que serviço. Quem não tem a habilidade
  nunca aparece como opção nesse serviço.
- **Recursos físicos**: cabine, lavatório, secador, maca. O *tipo* é da rede; a *instância* é da
  loja (duas cabines = duas linhas). Um serviço declara que tipos consome e em que quantidade.

### 1.3 Motor de disponibilidade — o coração do sistema

Dado uma loja, um carrinho (um ou mais serviços, cada um com profissional escolhida ou "sem
preferência") e um dia, devolve os horários possíveis. Um horário só é possível se **tudo** isto for
verdade ao mesmo tempo:

- A loja está aberta nesse intervalo. O horário de funcionamento é por dia da semana e admite mais do
  que uma faixa no mesmo dia (é assim que se representa a pausa de almoço). Feriados e horários
  especiais sobrepõem-se ao horário normal.
- A profissional está escalada nessa loja nesse intervalo. A escala é recorrente e **tem vigência**:
  trocar de escala é fechar a antiga e abrir uma nova, nunca editar a existente — senão o passado da
  agenda muda junto.
- A profissional não tem ausência marcada (folga, férias, formação, bloqueio avulso).
- A profissional está livre — não tem outro bloco a sobrepor-se, **folgas incluídas**.
- **Existe recurso físico livre** de cada tipo que o serviço exige. O motor reserva a pessoa e o
  equipamento juntos; sem isto duas colorações agendam para o mesmo lavatório.
- Respeita as regras da loja: granularidade dos horários oferecidos, antecedência mínima (não se
  marca para daqui a dez minutos) e antecedência máxima (não se marca para daqui a um ano).

Mais:

- **Vários serviços numa visita** encadeiam-se em sequência, com um intervalo configurável entre
  eles. O horário oferecido é o do conjunto.
- **"Sem preferência"** escolhe entre as profissionais habilitadas e livres, por uma estratégia
  declarada (por exemplo, equilibrar a carga do dia).
- **Só profissionais que aceitam marcação online** entram no funil público. A recepção não tem esse
  filtro.
- **A recepção pode ignorar as regras de antecedência.** É isso que é um encaixe.
- Ao confirmar, **o cliente manda apenas o instante escolhido** — quem replaneja quem faz o quê e em
  que recurso é o servidor, outra vez. Nunca se confia no plano que veio do navegador.
- Entre "consultei e estava livre" e "gravei" existe uma janela, e sob concorrência ela é atingida. A
  **trava definitiva é da base de dados**: uma restrição de exclusão impede dois blocos sobrepostos
  para a mesma profissional e para o mesmo recurso. Quando ela dispara, a aplicação responde "esse
  horário acabou de ser preenchido" e reapresenta as opções.

### 1.4 Ciclo de vida de uma marcação

Uma marcação é o envelope de um ou mais serviços. Cada serviço dentro dela guarda a sua
profissional, o seu horário, o seu preço e a sua duração.

Estados: **marcada → confirmada → check-in → em atendimento → concluída**, com as saídas
**cancelada pela cliente**, **cancelada pelo salão** e **falta (no-show)**.

- Cada mudança de estado fica registada com quem a fez, quando e porquê.
- Guarda-se a **origem**: site, balcão, telefone, WhatsApp, walk-in.
- **Cancelar apaga os blocos de ocupação.** A definição de "horário ocupado" é "existe bloco"; não
  existe bloco cancelado a filtrar em cada consulta.
- **Remarcar** é criar uma marcação nova a apontar para a antiga, não editar a antiga.
- O preço e a duração ficam **congelados** no momento em que se marca. Mexer na tabela de preços
  nunca reescreve o passado.

### 1.5 Comanda, pagamento e caixa

**Não existe uma comanda separada — a comanda é a própria marcação.** Os itens já lá estão com
profissional e preço. Fechar a comanda acrescenta-lhe:

- **Desconto** — no máximo um por marcação, com motivo e autor. Não mexe no preço congelado dos
  itens; é abatido por cima.
- **Pagamentos** — uma linha por método, porque uma visita pode ser meia em cartão e meia em
  dinheiro. Métodos: dinheiro, débito, crédito, outro.
- **Fecho** — trava novos pagamentos e descontos, e é o gatilho das comissões.

**Caixa**, por loja e por dia: abre-se com um valor inicial, recebe lançamentos ao longo do dia
(pagamentos em dinheiro entram sozinhos ao fechar comandas; reforços e sangrias são lançados à mão) e
fecha-se contando fisicamente a gaveta. O sistema mostra o **esperado** (abertura + entradas −
sangrias), guarda o **contado** e regista a **diferença**. O saldo corrente está visível o tempo todo
— ninguém devia ter de fechar o caixa para saber quanto tem na gaveta.

### 1.6 Comissões

- Regra em **percentagem**, com a mesma lógica de precedência do preço: **profissional + serviço →
  profissional → serviço → regra da casa**.
- Gerada **no fecho da comanda**, item a item. Quando há desconto, ele é **rateado
  proporcionalmente** pelos itens antes de aplicar a percentagem — e o rateio não pode perder
  cêntimos.
- A percentagem fica **congelada** junto com o valor: mudar a regra amanhã nunca reescreve comissão
  já gerada.
- Cada entrada está *pendente* ou *paga*. Há um ecrã onde se marcam como pagas em lote, por
  profissional, com confirmação em dois passos e verificação de que o total não mudou entretanto.

### 1.7 Avisos e mensagens

O contacto com a cliente é por **WhatsApp**, e o sistema **não envia sozinho**: prepara a mensagem e
abre a conversa. Quem carrega no botão é uma pessoa.

**Não existe agendador.** A fila de avisos é uma consulta: "quem se enquadra nesta rotina e ainda não
tem registo de envio". O que impede o aviso duplicado é o próprio registo. **Enviar é gravar; gravar
é sair da fila.** Sem worker, sem estado a dessincronizar.

Cinco rotinas:

| Rotina | Quem entra |
|---|---|
| Confirmar marcação | Ainda não recebeu nada escrito — venha do site, do balcão ou do telefone |
| Lembrete da véspera | Atende amanhã (é o aviso que mais evita falta) |
| Lembrete de hoje | Atende hoje, mais tarde |
| Pedir avaliação | Foi atendida ontem |
| Resgatar cliente | Faltou ou cancelou nos últimos dias |

Regra que não se pode confundir: **mandar a confirmação não é a cliente confirmar.** São dois factos
distintos — um é uma mensagem que saiu, o outro é o estado da marcação. A agenda mostra os dois.

Cada profissional manda as confirmações das clientes dela a partir da própria agenda; a dona vê na
grelha um indicador de quais já foram mandadas.

### 1.8 Clientes

- **O telefone é a identidade** e é único na rede: a mesma cliente nas duas lojas é a mesma ficha, e
  o histórico atravessa as lojas.
- A ficha guarda preferências (bebida, alergia, observação de atendimento, loja e profissional
  preferidas, língua), etiquetas, contagem de faltas e as datas da primeira e da última visita.
- **Notas internas** são visíveis só à equipa, nunca à cliente.
- Importação em CSV com pré-visualização antes de gravar.

### 1.9 Regras transversais (valem em todo o código)

1. **Todo o dinheiro é inteiro, em cêntimos.** Nunca vírgula flutuante, em lado nenhum.
2. **Toda a data é guardada em UTC** e convertida na borda com o **fuso da loja** — nunca o do
   servidor nem o do navegador.
3. **O preço e a duração congelam** no ato.
4. **Cancelar apaga o bloco.**
5. **A comissão é derivada mas persistida**, e nunca recalculada por cima do histórico.
6. **Overbooking é problema da base de dados**, não da aplicação.
7. Apagar mesmo (sem lixeira) onde apagar significa libertar horário.

### 1.10 Línguas

A superfície da cliente — montra, funil de marcação, área da conta, e-mail de código — existe em
**português, inglês e espanhol**, escolhidos num seletor que grava um cookie. **A área da equipa não
se traduz.** O conteúdo da base de dados (nomes de serviços, notas) fica na língua da casa. A língua
em que a cliente marcou fica guardada na ficha dela, e é a língua em que as mensagens lhe saem
depois.

---

## PARTE 2 — Fluxo de telas

### 2.1 Superfície pública (sem sessão)

```
/                    montra (quem não tem sessão)
  └─ /loja                    as lojas da rede
       └─ /loja/[loja]        a loja: fotos, morada, horário, preçário, equipa, estado
                              (aberto agora / fecha às X / abre amanhã às Y)
```

O botão principal em qualquer destas telas é **Marcar**. Existe também um endereço curto
(`/marcar`) que só reencaminha para o funil — é o link do Instagram e do cartaz.

### 2.2 Funil de marcação — quatro passos e um recibo

```
/agendar                              escolher a loja
  └─ /agendar/[loja]                  escolher o(s) serviço(s) e, se quiser, a profissional
       └─ /agendar/[loja]/horarios    escolher o dia e a hora
            └─ /agendar/[loja]/confirmar   nome, telefone, observação → gravar
                 └─ /agendar/[loja]/pronto/[id]   confirmação com dia, hora, serviços e valor
```

Regras do funil:

- O que já foi escolhido viaja na barra de endereço, não em sessão. Voltar atrás funciona, e o link
  pode ser partilhado.
- Cada passo revalida o anterior no servidor. Um serviço desativado entretanto, ou um horário que
  entretanto encheu, é apanhado no passo seguinte — nunca só no fim.
- Só serviços marcáveis online e profissionais que aceitam marcação online aparecem aqui.
- Não é preciso ter conta para marcar. O telefone é que identifica; se já existir ficha, a marcação
  cola-se a ela.
- O último ecrã é o recibo, e traz o caminho para a área da conta.

### 2.3 Área da cliente

```
/conta/entrar     escreve o telefone → recebe um código
/conta/verificar  escreve o código → sessão aberta
/conta            as marcações dela: próximas e passadas; cancelar; dados pessoais
```

Entra-se **sempre por código de uso único**, nunca por palavra-passe. O código tem prazo, número de
tentativas limitado, e serve para uma coisa só (um código pedido para recuperar palavra-passe não
abre sessão de cliente). A resposta a "este telefone existe?" é **sempre a mesma**, exista ou não —
senão o ecrã de entrada vira um localizador de clientes.

### 2.4 Entrada da equipa

```
/comecar               só existe enquanto não há dona nenhuma criada: cria a primeira conta
                       (protegida por um código de instalação). Depois, deixa de existir.
/entrar                telefone + palavra-passe
/entrar/esqueci        pede código por e-mail
/entrar/nova-senha     escreve o código e a palavra-passe nova
```

A equipa entra com palavra-passe; a cliente com código. São portas separadas e não se cruzam.

### 2.5 Operação — o dia-a-dia

Barra de navegação para a dona e o gerente: **Hoje · Agenda · Avisos · Caixa · Clientes**, mais
**Gestão**. A profissional só vê **A minha agenda**.

Nas secções que são por loja, a loja está na barra de endereço e há um seletor **Todas / Loja A /
Loja B** no topo. Quem só tem uma loja não vê o seletor.

```
/                     PAINEL DO DIA (dona e gerente)
                      Hoje: marcações, faturação, faltas, o que está a acontecer agora.
                      O mês: faturação, comparação com o mês anterior, gráfico dia a dia,
                      comissões a pagar. A equipa: produção por profissional, por loja.
                      Serviços mais faturados. Uma linha por loja.

/agenda               escolher a loja (ou cai direto na única do profissional)
  └─ /agenda/[loja]   A GRELHA DO DIA: uma coluna por profissional, hora à esquerda,
                      navegação por dia. Clicar num bloco abre o painel lateral:
                      cliente, serviços, valor, e os botões do estado seguinte
                      (Confirmar · Check-in · Iniciar · Concluir · Cancelar · Falta),
                      mais "Enviar confirmação" (que abre o WhatsApp e NÃO muda o estado).
       ├─ /agenda/[loja]/encaixe          marcar do balcão, sem as regras de antecedência
       ├─ /agenda/[loja]/remarcar/[id]    escolher novo horário; cria marcação nova ligada à antiga
       └─ /agenda/[loja]/comanda/[id]     FECHO: itens e valores, desconto, pagamentos
                                          (podem ser vários métodos), fechar. Fechar gera
                                          comissões e lança o dinheiro no caixa.

/avisos               escolher a loja
  └─ /avisos/[loja]   A FILA: separadores por rotina, cada um com a sua contagem. Cada linha
                      tem a cliente, a marcação e um botão que abre o WhatsApp com o texto
                      pronto. Ao enviar, a linha sai da fila.

/caixa                escolher a loja
  └─ /caixa/[loja]    Caixa fechado → abrir com valor inicial.
                      Caixa aberto → saldo corrente, lista de movimentos, lançar reforço ou
                      sangria, e fechar (contar a gaveta → o sistema mostra a diferença).
                      Em baixo, o histórico de sessões fechadas.

/clientes             lista com procura por nome ou telefone
  ├─ /clientes/novo       ficha nova
  ├─ /clientes/importar   CSV com pré-visualização antes de gravar
  └─ /clientes/[id]       a ficha: dados, preferências, notas internas, histórico de visitas
                          das duas lojas, botão para marcar para ela
```

### 2.6 Gestão

Separadores: **Unidades · Serviços · Comissões · Equipa**. Os três primeiros são só da dona (escopo
rede); **Equipa** o gerente também vê, limitado às lojas dele.

```
/admin/equipe            lista de profissionais
  └─ /admin/equipe/[id]  dados, lojas onde atende, habilidades (que serviços faz),
                         escala semanal com vigência, ausências (dia inteiro ou pedaço do dia),
                         aceita marcação online, ativa/inativa
/admin/unidades          lista das lojas
  └─ /admin/unidades/[id]  morada e contactos, horário de funcionamento (várias faixas por dia),
                           feriados e horários especiais, recursos físicos, fotos,
                           regras de marcação (antecedência, granularidade, janela de cancelamento)
/admin/servicos          catálogo por categoria
  └─ /admin/servicos/[id]  preço, duração, folgas, marcável online, recursos que consome,
                           exceções de preço por loja e por profissional
/admin/comissoes         regras por percentagem, com precedência; e o pagamento em lote
                         por profissional, com confirmação em dois passos
```

### 2.7 Regras de navegação

- A raiz `/` é **duas coisas**: montra para quem não tem sessão, painel do dia para quem tem.
- A loja vive na barra de endereço, sempre. O ecrã sem loja é um seletor, não um ecrã vazio.
- Loja inexistente e loja sem acesso dão **a mesma resposta**: não existe.
- Cada tela verifica a permissão **no servidor**, no início. Esconder o botão não é proteger o ecrã.
- Depois de gravar, volta-se para onde se estava a trabalhar, com a lista já atualizada.

---

## PARTE 3 — O que este sistema NÃO faz

Deliberado, não esquecido: sem stock ou consumo de produto; sem pacotes de sessões, fidelidade ou
cupões; sem ficha de anamnese nem galeria antes/depois; sem chat interno (o contacto é o WhatsApp
da casa); sem avaliação pós-atendimento dentro do sistema; sem marcação recorrente; sem faturação
fiscal, folha de pagamento ou integração com terminal de pagamento; sem aplicação nativa; sem lista
de espera automática quando alguém cancela.
