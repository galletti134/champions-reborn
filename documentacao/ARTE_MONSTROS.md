# Arte dos monstros por mundo

Hoje existem 4 sprites de monstro e 3 de chefe. Cada mundo usa esses sprites **recoloridos** (matiz,
saturação e brilho) e com nome próprio. A tabela está em `BESTIARY`, no fim de `codigo/core.js`.

## Como trocar por arte nova (um monstro de cada vez)

1. Gere a imagem (PNG com fundo transparente, personagem de corpo inteiro, de frente, ~500x760 px).
2. Coloque em `codigo/assets/`, por exemplo `mon-lobo-gelo.png`.
3. Adicione o nome na lista `SPRITE_LIST` em `codigo/art.js`.
4. Em `BESTIARY` troque o `sprite` do monstro: `sprite: 'mon-lobo-gelo'`.
5. Rode `python3 codigo/bundle.py` para gerar o jogo de novo.

## Sugestão de monstros novos (prompts)

Estilo igual ao dos atuais: arte de fantasia sombria, realista-pintada, corpo inteiro, de frente,
fundo transparente, iluminação dramática, sem texto.

| Mundo | Monstros (4) | Chefe |
|---|---|---|
| 1 Floresta Sombria | lobo das sombras, árvore viva (ent), aranha gigante, bruxa dos pântanos | Rei Goblin (atual) |
| 2 Deserto de Ossos | escorpião gigante, múmia, saqueador do deserto, golem de areia | Faraó dragão |
| 3 Picos de Gelo | lobo de gelo, yeti, esqueleto congelado, elemental de gelo | Dragão de gelo |
| 4 Trono de Magma | cão infernal, golem de lava, imp de fogo, cavaleiro em brasa | Demônio de fogo (atual) |
| 5 Abismo Eterno | espectro, tentáculo do vazio, cultista sombrio, devorador de almas | Senhor do abismo |
| 6 Ruínas Antigas | estátua viva, guardião de pedra, espírito de sacerdote, escorpião de ruínas | Rei das ruínas |
| 7 Caverna de Cristal | golem de cristal, morcego de cristal, aranha de gemas, elemental de cristal | Dragão de cristal |
| 8 Céu Celestial | anjo corrompido, grifo, sentinela de ouro, elemental de luz | Arcanjo caído |

Modelo de prompt: *"dark fantasy painted character art, full body, front view, [monstro], menacing pose,
dramatic rim lighting, detailed armor and textures, isolated on transparent background, no text"*.

Atenção: registre qual ferramenta de IA gerou cada imagem e confira os termos de uso dela.
