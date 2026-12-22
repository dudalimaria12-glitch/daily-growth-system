# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Uma pessoa usa cada conta. A persona é uma mulher jovem, médica no começo da carreira, que no mesmo dia tem plantão, estuda para a residência, cria conteúdo, toca os próprios negócios e cuida da casa, da saúde e do dinheiro.

Situação de uso: no celular, em pé, entre um compromisso e outro, para saber o que importa agora ou para guardar algo falando. No computador, para planejar a semana e ver o dinheiro.

Quem se cadastra com uma rotina parecida encontra as mesmas telas, com os próprios dados.

## Product Purpose
Uma central de comando pessoal: capturar rápido, decidir o que importa hoje, levar projetos até o fim e revisar a vida com clareza. Sucesso é menos dispersão, mais clareza e continuidade.

## Positioning
Junta medicina, estudo, conteúdo, negócios, dinheiro e vida pessoal no mesmo dia, com poucas prioridades (Top 3) e sem punir semanas ruins. Entende áudio e o começo de carreira na medicina: plantão, pessoa física ou jurídica, impostos.

## Operating Context
Celular primeiro, instalado como aplicativo (PWA); computador para planejamento e finanças. Convive com o Google Agenda e o Anki.

## Capabilities and Constraints
- Telas: Hoje, Semana, Afazeres (áudio), Inbox, Ideias (áudio), Calendário, Projetos, Metas, Revisões, Minha vida (11 áreas), Finanças (visão geral, lançamentos, contas e dívidas, impostos), Biblioteca e Configurações.
- Next.js e Tailwind 4 no Cloudflare Workers, com Supabase. Pouco JavaScript no cliente: ações no servidor e `<details>` nativo.
- Nunca guardar dados que identifiquem pacientes. Áreas marcadas como privadas ficam discretas em todas as telas.

## Brand Commitments
Nome "Duda OS". Português do Brasil, tom direto e acolhedor. Feminino sem ser infantil. As cores, a fonte e a marca da vela estão em DESIGN.md.

## Product Principles
1. Mostrar o que fazer agora antes de mostrar tudo.
2. Capturar tem que ser mais rápido que esquecer.
3. Poucos compromissos por dia; nada de métricas punitivas.
4. O app não pode virar mais um sistema para manter.

## Accessibility & Inclusion
Contraste AA, alvos de toque de pelo menos 40 px, teclado, movimento reduzido, tema claro e escuro, e leitura com a letra do aparelho em até 200%.
