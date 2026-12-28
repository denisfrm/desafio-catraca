# PRD: Catraca

**Approved**: 2026-12-27 - user: "Sim aprovo"

Fonte: [BRIEF.md](BRIEF.md). As regras R01 a R13 estão definidas lá; aqui são citadas pelo identificador. Decisões de projeto: [STATE.md](../.specs/STATE.md).

## Problema

A Catraca vende ingressos para eventos pequenos. Na primeira tentativa, cada feature funcionava sozinha e falhava ao encontrar as outras: evento cancelado deixava gente entrar, estorno contava como receita e um show de 100 lugares vendeu 112 ingressos. Este PRD define o que cada feature entrega às outras e como provar que a entrega funciona.

## Objetivos

- Passos 1 a 17 do Fluxo do avaliador passam na main, a partir de um clone limpo.
- As vagas ocupadas nunca passam da lotação, nem com compras simultâneas.
- Vitrine e API de parceiros usam as mesmas regras de venda.

## Nunca pode acontecer

| # | Nunca | Critério |
| --- | --- | --- |
| N1 | Vender acima da lotação | F03-AC06 |
| N2 | Um ingresso estornado, cancelado, recusado ou pendente liberar a entrada | F05-AC03, F05-AC04 |
| N3 | O mesmo ingresso liberar duas entradas | F05-AC06 |
| N4 | A resposta tardia do gateway mudar um ingresso de evento cancelado | F06-AC04 |
| N5 | A receita incluir estorno ou usar preço diferente do pago | F07-AC02 |
| N6 | Um organizador ver ou operar evento de outro | F02-AC09 |
| N7 | O número completo do cartão ou a senha em texto puro ir para o banco ou para os logs | F01-AC05, F03-AC11 |
| N8 | Um ingresso ficar pendente para sempre porque o app reiniciou | F03-AC09 |

## Features

| ID | Feature | Provê | Consome |
| --- | --- | --- | --- |
| F01 | Plataforma, contas e acesso | ambiente (subir, derrubar, gates, seed), sessão com usuário e papel, proteção da área de organizador, chave de parceiro | nada |
| F02 | Eventos e vagas | evento e seus estados (rascunho, publicado, cancelado), consulta de eventos à venda, cálculo de vagas (R05), bloqueio do evento para operações concorrentes, página de gestão restrita ao dono | F01: sessão, papel e proteção de área |
| F03 | Compra, gateway e ingressos | operação única de compra para os dois canais, ingresso com código, status e valor pago, resposta assíncrona do gateway | F01: sessão do participante. F02: evento à venda, vagas e bloqueio |
| F04 | API de parceiros | as três rotas do contrato fixo e vendas do canal API | F01: chave de parceiro. F02: eventos à venda e vagas. F03: compra e consulta de ingresso |
| F05 | Check-in | registro de check-in no ingresso | F02: página de gestão e estado do evento. F03: ingresso por código e status |
| F06 | Cancelamento de evento | transição do evento para cancelado e dos ingressos para estornado ou cancelado | F02: evento, bloqueio e página de gestão. F03: ingressos e resposta do gateway |
| F07 | Painel do evento | os seis números de R12 | F02: página de gestão e vagas. F03: ingressos e valor pago. F04: vendas da API. F05: check-ins. F06: estornos |

## Grafo de dependências

```mermaid
graph LR
  F01 --> F02
  F01 --> F03
  F01 --> F04
  F02 --> F03
  F02 --> F04
  F02 --> F05
  F02 --> F06
  F02 --> F07
  F03 --> F04
  F03 --> F05
  F03 --> F06
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
```

## Waves

| Wave | Features | Execução |
| --- | --- | --- |
| W1 | F01 | sequencial |
| W2 | F02 | sequencial |
| W3 | F03 | sequencial |
| W4 | F04, F05, F06 | paralela: uma branch, uma worktree e um PR por feature |
| W5 | F07 | sequencial, seguida do Fluxo do avaliador em um clone limpo |

As três features da W4 começam ao mesmo tempo. O merge segue a ordem F04, F05, F06. Antes da avaliação, cada branch incorpora a main, então a última a entrar prova o encontro com as anteriores.

## Critérios de aceite por feature

### F01: Plataforma, contas e acesso

- **F01-AC01** Em um clone limpo, um comando sobe o produto com a seed carregada, sem nenhuma chave de pagamento.
- **F01-AC02** Um comando encerra todas as portas e containers da subida. Subir de novo funciona, preserva os dados e roda a seed sem erro.
- **F01-AC03** Um comando roda os gates, testes automatizados incluídos, sem tocar nos dados do produto em execução.
- **F01-AC04** A seed cria organizador A, organizador B, um participante e a chave de parceiro. Rodar de novo não duplica nada.
- **F01-AC05** O visitante cria conta de participante com nome, e-mail e senha, entra e sai. A senha é guardada só como hash.
- **F01-AC06** Cadastro com e-mail já usado, e-mail mal formado ou senha curta é rejeitado com mensagem, e nenhuma conta é criada.
- **F01-AC07** O cadastro nunca cria organizador (R13).
- **F01-AC08** Visitante e participante não acessam nenhum endereço da área de organizador (R13).
- **F01-AC09** O `AGENTS.md` da raiz tem os comandos, as regras e o mapa dos artefatos, e o README tem comandos, endereços e credenciais.

### F02: Eventos e vagas

- **F02-AC01** O organizador cria evento com nome, data e hora de início, local, lotação e preço. O evento nasce rascunho (R01, R02).
- **F02-AC02** Campo faltando, lotação menor que 1 ou não inteira, preço zero ou negativo e data de início no passado são rejeitados ao criar e ao editar (R01).
- **F02-AC03** Rascunho não aparece na vitrine. Publicado aparece (R02).
- **F02-AC04** A vitrine mostra os eventos publicados e não cancelados, sem login, com nome, data, local, preço e vagas (R02, R05).
- **F02-AC05** Vagas disponíveis são a lotação menos pendentes e confirmados. Recusados, cancelados e estornados não ocupam vaga. Em evento cancelado, são zero (R05).
- **F02-AC06** Reduzir a lotação abaixo das vagas ocupadas é rejeitado. Reduzir até o número de ocupadas e aumentar são aceitos (R03).
- **F02-AC07** Cada evento tem página de gestão com URL própria, onde o dono edita e publica (R04).
- **F02-AC08** A lista do organizador mostra só os próprios eventos (R13).
- **F02-AC09** A URL de gestão de um evento, aberta por outro organizador, participante ou visitante, não exibe nenhum dado dele, e nenhuma ação enviada a ela tem efeito (R13).

### F03: Compra, gateway e ingressos

- **F03-AC01** O participante compra um ingresso na vitrine. O ingresso nasce pendente, ocupa vaga e a resposta não espera o gateway (R06).
- **F03-AC02** Cartão sem exatamente 16 dígitos é rejeitado antes de criar o ingresso.
- **F03-AC03** O gateway simulado responde conforme o final do cartão: 0001 aprova e 0002 recusa em 2 a 5 s; 0003 aprova e 0004 recusa em 30 a 40 s; qualquer outro recusa em 2 a 5 s (R08).
- **F03-AC04** Aprovação confirma o ingresso. Recusa o deixa recusado e libera a vaga (R05, R08).
- **F03-AC05** Sem vaga, a vitrine exibe `Ingressos esgotados` e nenhum ingresso é criado (R07).
- **F03-AC06** Com 30 compras simultâneas em um evento de lotação 5, exatamente 5 são aceitas. O teste repete em pelo menos 10 eventos novos (R07).
- **F03-AC07** Cada ingresso tem código único. "Meus ingressos" mostra evento, status e código dos ingressos do próprio participante e de mais ninguém (R09).
- **F03-AC08** O ingresso guarda o preço vigente na compra. Mudar o preço do evento não o altera (R03).
- **F03-AC09** Reiniciar o app com ingressos pendentes não perde a resposta do gateway (R08).
- **F03-AC10** Só participante logado compra na vitrine. Evento em rascunho ou cancelado recusa a compra (R02, R06).
- **F03-AC11** O número completo do cartão não é guardado no banco nem escrito em log.

### F04: API de parceiros

- **F04-AC01** As três rotas respondem com os campos, tipos e status HTTP do contrato fixo.
- **F04-AC02** Sem `X-Api-Key`, ou com chave inválida, as três rotas respondem 401 `unauthorized`.
- **F04-AC03** Os erros da compra seguem a ordem 422 `invalid_request`, 404 `event_not_available`, 409 `sold_out` (R02, R07).
- **F04-AC04** A listagem traz só eventos publicados e não cancelados (R02).
- **F04-AC05** A consulta funciona para ingresso dos dois canais. Ingresso inexistente responde 404 `ticket_not_found`.
- **F04-AC06** Trinta compras simultâneas pela API em um evento de lotação 5 dão 5 respostas 202 e 25 respostas 409, em pelo menos duas rodadas (R07).

### F05: Check-in

- **F05-AC01** Código inexistente ou de outro evento exibe `Ingresso inválido para este evento` (R10).
- **F05-AC02** Em evento cancelado, código do próprio evento exibe `Evento cancelado`, ou a mensagem aparece no lugar do campo (R10).
- **F05-AC03** Ingresso não confirmado exibe `Ingresso não confirmado` e não registra check-in (R10).
- **F05-AC04** Só ingresso confirmado e ainda não usado exibe `Entrada liberada` e registra o check-in (R10).
- **F05-AC05** Ingresso já usado exibe `Ingresso já utilizado` (R10).
- **F05-AC06** Dois check-ins simultâneos do mesmo código liberam uma única entrada (R10).

### F06: Cancelamento de evento

- **F06-AC01** O dono cancela um evento publicado, depois de confirmar a ação. Rascunho não pode ser cancelado (R11).
- **F06-AC02** Evento cancelado sai da vitrine, não vende e não pode ser editado, publicado nem reativado (R11).
- **F06-AC03** Em até 10 segundos, os confirmados ficam estornados e os pendentes, cancelados (R11).
- **F06-AC04** Resposta do gateway que chega depois do cancelamento não muda nenhum status (R11).
- **F06-AC05** Compra simultânea ao cancelamento nunca deixa ingresso pendente ou confirmado em evento cancelado (R11).

### F07: Painel do evento

- **F07-AC01** A página de gestão mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados, com as definições de R12.
- **F07-AC02** A receita soma o valor pago pelos confirmados, com o preço de cada compra, no formato `R$ 350,00` (R03, R12).
- **F07-AC03** Evento sem vendas mostra zeros e a lotação inteira como vagas disponíveis (R12).

## Critérios cross-feature

Um por dependência do grafo.

| ID | Dependência | Critério | Regras |
| --- | --- | --- | --- |
| X01 | F01 → F02 | O organizador da seed entra e cria um evento, que fica no nome dele. O organizador B não o vê. | R13 |
| X02 | F01 → F03 | Uma conta recém-criada compra e vê o ingresso em "Meus ingressos". Outra conta não o vê. | R06, R09 |
| X03 | F01 → F04 | A chave de parceiro da seed autentica as três rotas. | - |
| X04 | F02 → F03 | A compra só funciona em evento publicado. Lotação aumentada na gestão libera nova compra, e ingressos vendidos impedem a redução. | R02, R03, R05 |
| X05 | F02 → F04 | Publicar na gestão faz o evento aparecer na listagem da API, com preço e vagas iguais aos da vitrine. | R02, R05 |
| X06 | F03 → F04 | Compra na vitrine reduz `availableSeats` na API. Compra na API esgota a vitrine. A consulta acompanha a resposta do gateway. | R05, R07, R08 |
| X07 | F02 → F05 | O check-in funciona só na página de gestão do dono. Código do evento E2 é inválido em E1. | R04, R10, R13 |
| X08 | F03 → F05 | O código de "Meus ingressos" libera a entrada depois da aprovação, e não antes dela nem após recusa. | R08, R09, R10 |
| X09 | F02 → F06 | O cancelamento na página de gestão tira o evento da vitrine e zera as vagas. Um formulário de edição já aberto é rejeitado ao salvar. | R04, R05, R11 |
| X10 | F03 → F06 | Com um ingresso confirmado e um pendente de cartão 0003, o cancelamento deixa um estornado e um cancelado, e ambos continuam assim após 45 s. | R08, R11 |
| X11 | F02 → F07 | Mudar a lotação na gestão muda Vagas disponíveis no painel. O painel de outro organizador não é visível. | R05, R12, R13 |
| X12 | F03 → F07 | Compras a R$ 100,00, R$ 100,00 e R$ 150,00 mostram Receita R$ 350,00. Pendente e recusado não somam. | R03, R08, R12 |
| X13 | F04 → F07 | Compras da API e da vitrine somam nos mesmos números. | R06, R12 |
| X14 | F05 → F07 | Um check-in aumenta Check-ins em 1 e não muda Confirmados nem Receita. | R10, R12 |
| X15 | F06 → F07 | Depois do cancelamento, Confirmados, Pendentes, Check-ins, Vagas e Receita são zero, inclusive com check-in já feito, e Estornados conta os antigos confirmados. | R11, R12 |

### Encontros dentro da W4

Não são dependências do grafo. A feature que entra por último na main cobre o encontro no seu contrato.

| ID | Encontro | Critério | Contrato |
| --- | --- | --- | --- |
| X16 | F04 com F05 | Ingresso vendido pela API passa no check-in, e a consulta passa a responder `checkedIn: true`. | F05 |
| X17 | F04 com F06 | Evento cancelado some da listagem, a compra responde 404 `event_not_available` e a consulta mostra `refunded` e `cancelled`. | F06 |
| X18 | F05 com F06 | Ingresso confirmado de evento cancelado resulta em `Evento cancelado`, nunca em `Entrada liberada`. | F06 |

## Padrões que o brief não define

| # | Padrão |
| --- | --- |
| P1 | O mesmo participante pode comprar vários ingressos do mesmo evento, um por compra. |
| P2 | Conta de organizador não compra na vitrine. |
| P3 | Rascunho cuja data já passou pode ser publicado: R01 só trata de criar e editar. |
| P4 | Evento publicado pode ser editado em todos os campos, com as regras R01 e R03. |
| P5 | Senha tem no mínimo 8 caracteres. E-mail não diferencia maiúsculas. |
| P6 | O código do check-in aceita minúsculas e espaços nas pontas. |
| P7 | Evento esgotado continua na vitrine, com `Ingressos esgotados` no lugar da compra. |
| P8 | A seed cria só contas e chave, nenhum evento. |
| P9 | Derrubar o ambiente preserva os dados do banco. |
| P10 | Datas são digitadas e exibidas no horário de Brasília. |

## Fora de escopo

- Deploy e qualquer ambiente além do local.
- Gateway real, e-mail e notificações.
- App mobile e qualidade visual.
- Cadastro de organizador pelo produto e recuperação de senha.
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante.
- Atualização em tempo real: recarregar a página basta.
- Limite de requisições na API de parceiros e mais de uma chave de parceiro.
- Encerrar a venda na data de início (AD-004).
