---
name: Duda OS
description: Central de comando pessoal em que o dia é a janela de vento e o Top 3 é a vela do kite.
colors:
  mar-fundo: "#05403e"
  mar-raso: "#0b5652"
  espuma: "#e6f5f1"
  bruma: "#a5d0c7"
  verde-acao: "#00665c"
  verde-acao-forte: "#004f47"
  verde-agua: "#cfeae4"
  rosa-vela: "#ff6fa1"
  rosa-vela-claro: "#ff92b8"
  tinta-na-vela: "#33061a"
  rosa-tinta: "#d81e63"
  rosa-texto: "#b01450"
  rosa-nevoa: "#fce1eb"
  sol: "#ffc83d"
  sol-nevoa: "#ffedbd"
  tinta-no-sol: "#3a2600"
  nevoa: "#e6efed"
  painel: "#ffffff"
  nevoa-funda: "#d9e6e3"
  linha: "#c9dad6"
  contorno: "#6d8b86"
  tinta: "#06302e"
  tinta-suave: "#46625f"
  certo: "#28713b"
  certo-nevoa: "#dff0df"
  atencao: "#7d4b00"
  atencao-nevoa: "#fdeec5"
  perigo: "#a92c0f"
  perigo-nevoa: "#fde5dc"
  receita: "#006f94"
  despesa: "#df6a4e"
  area-estudos: "#2b5797"
  area-conteudo: "#a83260"
  area-comunidade: "#96409a"
  area-agencia: "#5b4b9e"
  area-negocios: "#066a78"
  area-privada: "#4a6572"
  area-casa: "#8a4b14"
  area-lazer: "#7d5a00"
  nevoa-escuro: "#041f1f"
  painel-escuro: "#0b302f"
  nevoa-funda-escuro: "#123d3b"
  linha-escuro: "#1e4e4b"
  contorno-escuro: "#5c8a84"
  tinta-escuro: "#e4f4f0"
  tinta-suave-escuro: "#97bab3"
  verde-acao-escuro: "#5ed6c0"
  verde-acao-forte-escuro: "#8be6d5"
  verde-agua-escuro: "#12463f"
  tinta-no-verde-escuro: "#03211f"
  rosa-tinta-escuro: "#ff7aa8"
  rosa-texto-escuro: "#ff9bbe"
  rosa-nevoa-escuro: "#4a1730"
  sol-nevoa-escuro: "#4a3a10"
  certo-escuro: "#8fd39b"
  certo-nevoa-escuro: "#16402a"
  atencao-escuro: "#f3c566"
  atencao-nevoa-escuro: "#43340f"
  perigo-escuro: "#ff9b7d"
  perigo-nevoa-escuro: "#4b2116"
  receita-escuro: "#30aebd"
  despesa-escuro: "#df7a60"
typography:
  display:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 122"
  display-celular:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 122"
  display-dia:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 122"
  numero:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontVariation: "'wdth' 122"
  headline:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 122"
  title:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.375
    fontVariation: "'wdth' 104"
  body:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    fontVariation: "'wdth' 104"
  label:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.5
    fontVariation: "'wdth' 104"
  hora-do-arco:
    fontFamily: "Anek Latin, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1
rounded:
  lg: "8px"
  xl: "10px"
  2xl: "12px"
  3xl: "16px"
spacing:
  linha: "8px"
  dentro: "12px"
  painel: "16px"
  painel-largo: "20px"
  secao: "28px"
  pagina: "40px"
components:
  button-primary:
    backgroundColor: "{colors.verde-acao}"
    textColor: "{colors.painel}"
    rounded: "{rounded.xl}"
    padding: "8px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.verde-acao-forte}"
  button-kite:
    backgroundColor: "{colors.rosa-vela}"
    textColor: "{colors.tinta-na-vela}"
    rounded: "{rounded.xl}"
    padding: "8px 16px"
    height: "44px"
  button-kite-hover:
    backgroundColor: "{colors.rosa-vela-claro}"
  button-sea:
    backgroundColor: "{colors.mar-raso}"
    textColor: "{colors.espuma}"
    rounded: "{rounded.xl}"
    padding: "8px 16px"
    height: "44px"
  button-soft:
    backgroundColor: "{colors.nevoa-funda}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.xl}"
    padding: "8px 14px"
    height: "44px"
  input:
    backgroundColor: "{colors.painel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.xl}"
    padding: "8px 12px"
    height: "44px"
  panel:
    backgroundColor: "{colors.painel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.3xl}"
    padding: "20px"
  sea-panel:
    backgroundColor: "{colors.mar-fundo}"
    textColor: "{colors.espuma}"
    rounded: "{rounded.3xl}"
    padding: "28px"
  badge-hora:
    backgroundColor: "{colors.sol}"
    textColor: "{colors.tinta-no-sol}"
    rounded: "6px"
    padding: "2px 6px"
  nav-item-active:
    backgroundColor: "{colors.espuma}"
    textColor: "{colors.mar-fundo}"
    rounded: "{rounded.lg}"
    height: "40px"
---

# Design System: Duda OS

## Overview

**Creative North Star: "A janela de vento"**

O dia é um céu aberto na orla, das 6h à meia-noite, e o Top 3 é a vela do kite: três gomos, um por prioridade. O gomo é contorno enquanto a prioridade não foi escolhida, meio cheio quando foi e cheio quando está feita. Abrir o app é olhar o céu: que hora é, o que vem depois e quanto da vela já encheu.

O verde do mar fundo é também a cor do pijama cirúrgico, e segura a estrutura inteira: menu, cabeçalho no celular e o painel principal de cada tela. O resto é claro e plano, para o trabalho aparecer. O resultado é feminino pela energia do rosa e pela letra larga, não por enfeite.

O app é uma ferramenta usada em pé, entre um compromisso e outro. Quando o visual e a tarefa disputam espaço, a tarefa ganha.

**Key Characteristics:**
- Uma cor de base com muita presença (verde do mar) e dois avisos raros: rosa para o agora, amarelo para hora marcada.
- Uma família de letra em duas larguras: larga nos títulos, como letra pintada em vela; quase normal no texto.
- Painéis brancos e planos sobre a névoa, sem borda e sem sombra.
- Um desenho próprio, a vela, que é marca, ícone, estado do Top 3 e tela vazia.
- Números com algarismos da mesma largura, alinhados à direita.

## Colors

Mar, vela, sol e névoa. As cores ficam em variáveis no `src/app/globals.css`, uma vez para cada tema, e chegam aos componentes pelos nomes do Tailwind (`bg-sea`, `text-kite-ink`, `bg-sun`).

### Primary
- **Mar fundo** (`--sea`, #05403e): menu lateral, cabeçalho do celular e o painel principal da tela. Igual nos dois temas.
- **Mar raso** (`--sea-2`, #0b5652): o céu do arco, botões e trilhos sobre o mar.
- **Espuma** e **bruma** (`--on-sea`, #e6f5f1 e `--on-sea-muted`, #a5d0c7): texto e texto secundário sobre o mar.
- **Verde de ação** (`--brand`, #00665c; #5ed6c0 no escuro): botões principais, links, progresso e marcação de tarefa fora do Top 3.

### Secondary
- **Rosa de vela** (`--kite-air`, #ff6fa1, com texto #33061a): sobre o mar, para capturar, gravar e os gomos da vela.
- **Rosa de tinta** (`--kite`, #d81e63, e `--kite-ink`, #b01450; #ff7aa8 e #ff9bbe no escuro): sobre painel claro, para a estrela do Top 3 e o dia de hoje.

### Tertiary
- **Sol** (`--sun`, #ffc83d, com texto #3a2600): compromisso com hora que ainda vem.
- **Azul de entrada** (`--income`, #006f94; #30aebd no escuro) e **coral de saída** (`--expense`, #df6a4e; #df7a60 no escuro): só em dinheiro. O par foi conferido para daltonismo nos dois temas.
- **Cores das áreas** (de #2b5797 a #7d5a00): onze tons fechados, um por área da vida. Só no selo da área (`AreaIcon`), sempre com ícone branco por cima.

### Neutral
- **Névoa** (`--bg`, #e6efed; #041f1f no escuro): o chão da página.
- **Painel** (`--surface`, #ffffff; #0b302f no escuro) e **névoa funda** (`--surface-2`, #d9e6e3; #123d3b no escuro): conteúdo, e trilhos e botões leves.
- **Tinta** e **tinta suave** (`--fg`, #06302e e `--muted`, #46625f): texto. O cinza é sempre puxado para o verde.
- **Linha** e **contorno** (`--line`, #c9dad6 e `--field`, #6d8b86): divisória entre itens e borda de campo.

### Named Rules
**Regra da Vela.** Rosa é o agora: Top 3, hoje, gravar e capturar. Em qualquer outro lugar ele deixa de avisar.

**Regra do Sol.** Amarelo é hora marcada que ainda vem. Passou ou foi feita, perde a cor.

**Regra do Painel Único.** Uma tela tem no máximo um painel verde do mar, com o assunto principal dela. Se nada é principal, não há painel.

## Typography

**Display Font:** Anek Latin (com ui-sans-serif, system-ui)
**Body Font:** Anek Latin

Uma família variável, carregada por `next/font` com o eixo de largura. Os títulos usam 122% de largura e o texto usa 104%. O contraste vem da largura e do peso, não de uma segunda fonte.

### Hierarchy
- **Display** (800, 1.75rem no celular e 2.25rem a partir de 768px, 1.1, -0.02em): título da tela. No painel do dia chega a 2.5rem.
- **Headline** (700, 1.125rem, 1.375): título de cada painel. Números de destaque usam a mesma largura em 2.25rem a 3.75rem.
- **Title** (500, 0.9375rem, 1.375, classe `text-item`): nome de tarefa, pessoa, conteúdo, item de lista.
- **Body** (400, 0.875rem): texto corrido e valores, com até 58ch de largura. Campos de formulário sobem para 1rem no celular.
- **Label** (500, 0.8125rem, classe `text-note`): nome de campo e a nota embaixo de um item. O menor tamanho é 0.75rem, em etiquetas.
- As horas do arco usam 16 unidades do próprio desenho e acompanham o tamanho dele.

### Named Rules
**Regra de uma Voz Só.** Uma família, duas larguras. Destaque é peso ou tamanho, nunca caixa alta nem outra fonte.

**Regra da Letra Grande.** Tamanho de texto é sempre em rem. Linhas quebram com `flex-wrap` quando a letra do aparelho cresce até 200%.

## Layout

No computador, menu fixo de 248px à esquerda e conteúdo de até 1152px. No celular, cabeçalho no topo e cinco abas embaixo; o menu lateral entra a partir de 768px. As telas com duas colunas usam cerca de 1.6 para 1 (Hoje a partir de 1024px, as outras a partir de 1280px), com a coluna larga para o trabalho e a estreita para contexto.

Os painéis ficam a 16px um do outro (20px em telas largas), com 16px de respiro interno (20px a partir de 640px). Dentro do painel, os itens são linhas separadas por um fio, nunca cartões dentro de cartões. Componentes que aparecem em colunas de larguras diferentes respondem ao próprio espaço, com container queries.

Alvos de toque têm pelo menos 40px, e 44px em botões e campos.

## Elevation & Depth

Não há sombra. A profundidade vem do tom: névoa, painel, névoa funda. O painel verde do mar é o ponto mais forte da tela.

### Named Rules
**Regra do Chão Liso.** Painel não tem borda nem sombra. Se um painel não se separa do fundo, a cor está errada.

## Shapes

Cantos suaves e constantes: 16px em painéis, 10px em botões e campos, 8px em itens de menu e ícones, 6px em etiquetas. Círculo é para marcar tarefa, gravar, o dia de hoje no calendário e a inicial da pessoa.

A forma própria é a vela: um arco em três gomos com cortes inclinados, desenhado em código em `src/components/kite.tsx`. Os ícones comuns são da Lucide, em traço único.

## Components

### Buttons
Diretos e baixos, com 44px de altura e cantos de 10px.
- **Principal** (`btnCls`): verde de ação, um por formulário.
- **De vela** (`btnKiteCls`): rosa, sobre o mar, para capturar e gravar.
- **Sobre o mar** (`btnSeaCls`): mar raso, para a opção secundária.
- **Leve** (`btnSoftCls`): névoa funda, quando várias ações aparecem lado a lado.
- **Contorno** (`btnGhostCls`): ação secundária sozinha em um painel.
- Ao passar o mouse, o tom fica mais forte. O foco é um contorno de 2px (verde no claro, amarelo sobre o mar). Desligado fica a 55%.

### Chips
Etiquetas de 12px com canto de 6px e fundo no tom claro do estado (`Badge`): neutra, verde, certo, atenção, perigo. A de hora marcada é a única com fundo cheio, no amarelo.

### Cards / Containers
`Card` é o painel branco com título e, se houver, uma ação em texto à direita. `Stats` junta de dois a quatro números em uma faixa só, separados por fios. `Disclosure` e `Extras` guardam o que é opcional atrás de um "+".

### Inputs / Fields
Fundo de painel, borda de 1px no contorno, cantos de 10px, 44px de altura e nome sempre visível acima. No foco, borda verde e um anel de 2px a 25%.

### Navigation
Menu sobre o mar em três grupos (Dia a dia, Planejar, Vida). O item atual é um bloco claro de espuma com texto do mar. As linhas apertam junto com a altura da janela (`--slack` e `--row`, em `.side-menu`), para o menu caber inteiro a partir de 535px de altura; ao pôr um item novo, confira de novo em 535, 551, 690, 768 e 904px. Configurações fica fora da parte que rola, sempre à vista acima do nome; se a janela for ainda mais baixa, só os grupos rolam e a borda esmaece (sem esse efeito, por movimento reduzido ou navegador sem suporte, aparece uma barra fina). No celular, a aba atual tem o ícone sobre verde-água. As abas dentro de uma tela (`TabStrip`) rolam de lado no toque, mostram que há mais com um esmaecido e trazem a aba atual para o centro.

### Tarefa
Uma linha: círculo para concluir, nome, etiquetas, estrela do Top 3, seta para amanhã e lixeira. Tocar no nome abre a edição no mesmo lugar. No celular, ao abrir, as ações viram texto dentro do formulário e ele ocupa a linha inteira.

### O arco do dia (`DayArc`)
O céu das 6h à meia-noite, com a parte vivida em traço claro, compromissos em amarelo e um ponto branco na hora de agora. A vela voa logo acima do ponto, presa à barra, sem cobrir o que vem a seguir. As linhas passam por trás das horas. Concluir uma prioridade enche um gomo e a vela puxa uma vez (760ms), girando em torno da barra. É o único movimento com personalidade do app; as outras transições levam de 150 a 240ms e somem com movimento reduzido.

### Tela vazia (`EmptyState`)
A vela em contorno, uma frase do que fazer e a ação. Quando o vazio é uma vitória, como a Inbox zerada, a vela aparece cheia.

## Do's and Don'ts

### Do:
- **Do** começar cada tela pelo que a pessoa veio fazer ou saber, no painel verde do mar quando houver um assunto principal.
- **Do** usar os componentes de `src/components/ui.tsx`; mudar ali muda todas as telas.
- **Do** manter contraste de pelo menos 4.5:1 em todo texto, nos dois temas, e conferir a cor nova nos dois.
- **Do** pôr a data, o total ou a explicação embaixo do título, como nota.
- **Do** usar `tabular-nums` e alinhamento à direita em dinheiro.
- **Do** mostrar o atraso com o texto "atrasada" e a data, além da cor.
- **Do** conferir no Windows, onde toda área que rola mostra uma barra: só a página rola, menu e abas nunca mostram barra própria.

### Don't:
- **Don't** usar rosa como enfeite, nem em título, gráfico ou botão comum.
- **Don't** pôr etiqueta pequena acima do título, caixa alta espaçada ou numeração de seção.
- **Don't** usar sombra, vidro, desfoque, degradê em texto ou barra colorida na lateral de um painel.
- **Don't** colocar um painel dentro de outro.
- **Don't** trazer uma segunda fonte, nem tamanho de texto em pixel.
- **Don't** escolher emoji ou símbolo de texto no lugar de ícone. A exceção é o emoji que a própria pessoa escolher para uma área.
- **Don't** transformar semana ruim em número vermelho: hábito mostra só o que foi feito e a meta.
