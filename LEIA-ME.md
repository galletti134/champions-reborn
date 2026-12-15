# Champions Reborn — RPG clicker de fantasia sombria (versão 1.1)

Jogo de RPG clicker em HTML5, arquivo único, roda offline no navegador.

## Como jogar

1. Abra `jogo/champions-reborn.html` com duplo clique (Chrome, Edge, Firefox, Safari).
2. Funciona no PC e no celular. Não precisa de internet nem instalar nada.

## Mecânica

| Elemento | Como funciona |
|---|---|
| **Ataque** | Você toca no monstro. Só o seu personagem bate por clique. |
| **Aliados** | Atacam sozinhos, cada um com seu DPS. |
| **Crítico** | 5% de chance no início, até 50%. Dano ×2. |
| **Ouro** | Cada monstro morto paga. Cresce 20% por fase. |
| **Fases** | 10 fases por mundo. O boss é a fase 10. |
| **BOSS** | Botão vermelho: você decide quando desafiar. |
| **Farm** | Perdeu o boss? Fica na fase matando monstros até melhorar. |
| **Mundos** | 8 mundos com cenário próprio. Cada mundo vira mais difícil e libera 1 herói novo. Depois do mundo 8 o jogo continua mais difícil, repetindo os cenários. |

## Os 8 mundos

1. Floresta Sombria
2. Deserto de Ossos
3. Picos de Gelo
4. Trono de Magma
5. Abismo Eterno
6. Ruínas Esquecidas
7. Caverna de Cristal
8. Céu Celestial

## Os 9 personagens

- **VOCÊ** (Campeão) — ataca só no clique
- Lyra (Arqueira) — mundo 1
- Eldrin (Arcano) — mundo 2
- Vex (Sombra) — mundo 3
- Siria (Clériga) — mundo 4
- Malok (Berserker) — mundo 5
- Brann (Paladino) — mundo 6
- Nyx (Necromante) — mundo 7
- Zara (Cavaleira Dragão) — mundo 8

## Arquivos

```
champions-reborn/
├── jogo/champions-reborn.html   <- O JOGO (abra este)
├── manifest.webmanifest, sw.js, icon-*.png   <- app instalável (PWA)
├── codigo/                      <- código-fonte separado
│   ├── core.js      estado, fórmulas, save
│   ├── art.js       desenho dos sprites
│   ├── battle.js    combate, dano, boss
│   ├── ui.js        HUD e painéis
│   ├── main.js      loop e entrada
│   ├── index.html   versão com arquivos separados
│   ├── bundle.py    empacotador (gera o arquivo único)
│   ├── assets/      24 imagens (sprites e cenários)
│   └── simulacao/   scripts de balanceamento
├── capturas/                    <- prints reais do jogo (v1.1; combate v1.2, animações v1.3 e progressão v1.4 também em capturas/)
└── documentacao/
    ├── BALANCEAMENTO.md
    ├── COMO_EDITAR.md
    ├── ARTE_MONSTROS.md
    └── CHANGELOG.md
```

## Perfis, progresso e app

- Ao abrir, você escolhe um **perfil** (até 4 por aparelho). Cada perfil tem o próprio progresso.
  O perfil JOGADOR usa o save antigo, então quem já jogava não perde nada.
- O jogo salva sozinho no navegador (localStorage). Se limpar os dados do site, o progresso some:
  use **MAIS > PERFIL > EXPORTAR PROGRESSO** para guardar um código de backup e
  **IMPORTAR PROGRESSO** para recuperar (também serve para levar o progresso a outro aparelho).
- Não existe conta na nuvem ainda: o "login" é local.
- **App instalável:** no Android (Chrome) use "Instalar app"; no iPhone (Safari) use
  Compartilhar > "Adicionar à Tela de Início". Depois do primeiro acesso funciona sem internet.
- Atalhos de teste (tecla G dá ouro etc.) só funcionam se a URL tiver `?debug`.

## Créditos

Toda a arte (personagens, monstros e cenários) foi gerada com IA especificamente
para este projeto. Nenhum asset de terceiros foi usado. A apresentação e a mecânica são
inspiradas em Juggernaut Champions (MY.GAMES, 2016), sem uso de nenhum material dele.

Atenção: registre qual ferramenta de IA gerou cada imagem e confira os termos dela
antes de publicar o jogo comercialmente.
