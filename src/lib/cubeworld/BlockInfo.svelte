<script lang="ts">
    import { BLOCK_TYPES } from './blocks'
    import type { Game } from './game.svelte'

    let { game, blockId }: { game: Game; blockId: string } = $props()

    let block = $derived(game.blocks[blockId])
    let def = $derived(block && BLOCK_TYPES[block.type])
    let inside = $derived(game.sticksByBlock[blockId] ?? [])
    let residents = $derived(def?.capacity ? game.residents(blockId) : [])
    let workers = $derived(inside.filter((s) => s.state === 'working').length)
</script>

{#if block && def}
    <div class="block-info">
        <!-- same for every block -->
        <div>Inside: {inside.length}</div>

        <!-- block-specific -->
        {#if def.capacity}
            <div>Residents: {residents.length}/{def.capacity}</div>
            {#each residents as stick, i (stick.id)}
                <div>Resident {i + 1}: {game.describe(stick)}</div>
            {/each}
        {/if}
        {#if def.maxWorkers}
            <div>Workers: {workers}/{def.maxWorkers}</div>
        {/if}

        <hr />
        <div>Sell for: {game.sellPrice(blockId)}</div>
        <button onclick={() => game.sell(blockId)}>Sell</button>

        <hr />
        <div>{def.name} @ {game.where(blockId)}</div>
    </div>
{/if}

<style>
    .block-info {
        min-width: 200px;
        padding: 0.25rem 0.5rem;
        border: 4px groove black;
        background: white;
        color: black;
        font-family: monospace;
        white-space: nowrap;
    }

    .block-info button {
        font-family: monospace;
    }
</style>
