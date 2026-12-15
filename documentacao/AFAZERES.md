# Lista de afazeres — Champions Reborn

Marque com `[x]` o que for concluído. Última atualização: v1.6.

## Em destaque (não esquecer)

- [ ] **Criar monstros novos e macabros com IA** (formas diferentes em vez de só recolorir)
  - [ ] Aprovar o tema e a lista de monstros por mundo (ideias em `ARTE_MONSTROS.md`; mais terror, sem gore explícito)
  - [ ] Eu escrevo os prompts de imagem no mesmo estilo dos heróis; você gera as imagens na mesma ferramenta de IA
  - [ ] Receber os PNGs com fundo transparente e encaixar no jogo (`BESTIARY`)
  - [ ] Converter para WebP e carregar por mundo, para o arquivo não passar de 30 MB
  - [ ] Variações raras "elite" com aura e jeito próprio de se mover ou atacar
  - [ ] Registrar qual ferramenta de IA gerou cada imagem e conferir se a licença permite uso comercial

## Próximas melhorias

- [ ] Comprar vários níveis de uma vez (x1, x10, MAX)
- [ ] Tutorial curto no primeiro uso e aviso de "novo herói disponível"
- [ ] Conta na nuvem (Firebase ou Supabase) para sincronizar entre aparelhos. A tela de perfil já deixa o espaço.
- [ ] Estatísticas mais ricas (ouro por minuto, tempo jogado)
- [ ] Habilidades ativas dos aliados (adiado a pedido)

## Conferir e calibrar

- [ ] Testar em celular de verdade: instalação do app, tela cheia, vibração, volume dos sons e música
- [ ] Calibrar com o jogo real: bônus das relíquias, ganho offline, Essência do renascer
- [ ] Revisar a dificuldade dos chefes depois que as relíquias entrarem no jogo

## Concluído

- [x] v1.1 Correções: cenários dos mundos 6 a 8, aliados 6 a 8, botão MAPA, painel STATUS, 8 aliados na tela
- [x] v1.2 Combate individual dos aliados (flecha, orbe, adaga, golpe)
- [x] v1.3 Animações, sons sintetizados, música por mundo e vibração
- [x] v1.3.1 Toque em qualquer lugar da tela bate no inimigo
- [x] v1.4 Ganho offline, renascer, relíquias, missões, conquistas, evolução dos heróis, tipos de monstro, mecânicas de chefe, tesouro
- [x] v1.5 Perfis locais (login), backup por código e app instalável (PWA)
- [x] v1.6 Monstros e chefes próprios para cada mundo (recoloridos)

- [ ] **Arte das armaduras do herói principal (IA):** regerar as imagens em tamanho maior (1000 px de altura ou mais), sem aura nem fundo; e recolocar as armaduras Divina (nível 135) e Suprema (150), que foram tiradas do jogo por estarem com baixa qualidade (adicionar no `KAEL_TIERS`). Ver `KAEL_TIERS` e `assets/kael-XX.webp`.
- [ ] Rever o custo de renascer: na simulação, renascer cedo (fase 31) exige esperas muito longas a partir do 5º renascimento.
