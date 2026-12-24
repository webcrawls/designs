<script lang="ts">
    import ShopItem from "./ShopItem.svelte";
    import ControlBar from "./ControlBar.svelte";
    import Inventory from "./Inventory.svelte";
    import BlockContainer from "./BlockContainer.svelte";
    import { BLOCK_TYPES, type BlockType } from "./blocks";
    import { Game } from "./game.svelte";

    const game = new Game();

    $effect(() => game.start());
</script>
<main>
    <div class="control-bar-wrapper">
        <ControlBar {game} />
    </div>
    <div class="block-container-wrapper">
        <BlockContainer {game} />
    </div>
    <aside class='block-menu'>
        <div class="block-info">
            <p>Coins: {game.coins}</p>
            <p>Population: {game.population}</p>
            <p>Work spots: {game.workSpots.taken}/{game.workSpots.total}</p>
            <p>
                Grid: {game.grid[0].length}x{game.grid.length}
                <button disabled={game.coins < game.gridPrice()} onclick={() => game.upgradeGrid()}>
                    Upgrade ({game.gridPrice()})
                </button>
            </p>
            <Inventory {game} />
        </div>
        <div class='block-selector'>
            {#each Object.keys(BLOCK_TYPES) as BlockType[] as type}
                <ShopItem {game} {type} price={game.priceOf(type)} freeLeft={game.freeLeft(type)} disabled={!game.canAfford(type)} />
            {/each}
        </div>
    </aside>
</main>

<style>
    

    main {
        background-color: gray;
        width: 100vw;
        height: 100vh;

        display: grid;
        grid-template-columns: 4fr minmax(150px, 1fr);
        grid-template-rows: auto minmax(0, 1fr); /* control bar, then the game */

        overflow: hidden;
    }

    .control-bar-wrapper {
        grid-column: 1 / -1; /* full width */
    }

    .block-selector {
        display: flex;
        flex-direction: column;
        width: 100%;
        justify-content: center;
        align-items: center;
        gap: 2rem;
        padding: 2rem;
    }

    .block-container-wrapper {
    }

    .block-menu {
        width: 100%;
        height: 100%;
        border: 4px solid black;
        overflow-y: scroll;
    }
</style>