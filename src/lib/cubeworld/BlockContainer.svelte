<script lang="ts">
    import BlockSlot from "./BlockSlot.svelte";
    import BlockInfo from "./BlockInfo.svelte";
    import type { Game } from "./game.svelte";

    let { game }: { game: Game } = $props();
</script>

<div class='block-containers' style:--cols={game.grid[0].length}>
    {#each game.grid as row, r}
        {#each row as id, c}
            <!-- a wide block gets one wide slot, at its leftmost cell; skip the others it covers -->
            {#if !id || game.cells[id]?.[1] === c}
                <BlockSlot
                    {game}
                    block={id ? game.blocks[id] : null}
                    sticks={id ? game.sticksByBlock[id] : []}
                    toasts={id ? game.toastsByBlock[id] : []}
                    ontoastend={(toastId) => game.removeToast(toastId)}
                    pos={[r, c]}
                >
                    {#snippet info()}
                        {#if id}<BlockInfo {game} blockId={id} />{/if}
                    {/snippet}
                </BlockSlot>
            {/if}
        {/each}
    {/each}
</div>

<style>
    .block-containers {
        border: 4px solid black;
        width: 100%;
        height: 100%;

        display: grid;
        grid-template-columns: repeat(var(--cols), 140px);
        grid-auto-rows: 140px;
        place-content: center;
    }
</style>
