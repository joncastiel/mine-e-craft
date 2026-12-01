# Mine Craft Mobile (HTML/CSS/JS)

Clone estilo Minecraft para navegador, pensado para **celular**: menu, criar mundo com nome (seed), mundo infinito em chunks, **32 blocos** com texturas geradas, inventário, crafting 2×2 e 3×3, picaretas e espadas.

## Como jogar

1. Abra um servidor local na pasta do projeto (módulos ES não funcionam abrindo `index.html` direto no disco).
2. No terminal:

```bash
npx --yes serve .
```

3. Acesse o endereço exibido no celular (mesma rede Wi‑Fi) ou no PC.

## Controles (mobile)

- **Zona central da tela**: arraste para olhar ao redor.
- **D-pad**: mover.
- **Pular / Quebrar / Colocar**: botões à direita.
- **Inventário / Craft**: barra inferior.

## Controles (teclado / PC)

- `WASD` mover, `E` inventário, `Espaço` pular.
- Arraste com o mouse no canvas para olhar (clique e arraste).

## Estrutura

- `index.html` – telas (menu, criar mundo, configurações, jogo)
- `css/styles.css` – layout mobile-first
- `js/` – mundo procedural, renderização (Three.js via CDN), inventário e crafting

Three.js é carregado apenas como biblioteca 3D no navegador; o resto é **JavaScript puro** sem React ou frameworks de UI.