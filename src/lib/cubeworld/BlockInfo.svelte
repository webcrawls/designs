<script lang="ts">
    import { BLOCK_TYPES } from './blocks'
    import { ITEM_TYPES } from './items'
    import type { StickState } from './sticks'
    import type { Game } from './game.svelte'

    let { game, blockId }: { game: Game; blockId: string } = $props()

    let block = $derived(game.blocks[blockId])
    let def = $derived(block && BLOCK_TYPES[block.type])
    let inside = $derived(game.sticksByBlock[blockId] ?? [])
    let residents = $derived(def?.capacity ? game.residents(blockId) : [])
    const countInside = (state: StickState) => inside.filter((s) => s.state === state).length
</script>

{#if block && def}
    <div class="block-info">
        {#each game.problems(blockId) as problem}
            <div class="problem">{problem}</div>
        {/each}

        <!-- block-specific. Counts are of sticks using the block, not ones passing through -->
        {#if def.capacity}
            <div>Residents: {residents.length}/{def.capacity}</div>
            {#each residents as stick, i (stick.id)}
                <div>Resident {i + 1}: {game.describe(stick)}</div>
            {/each}
        {/if}
        {#if def.maxWorkers}
            <div>Workers: {countInside('working')}/{def.maxWorkers}</div>
        {/if}
        {#if def.relax}
            <div>Relaxing: {countInside('resting')}/{def.relax.max}</div>
        {/if}
        {#if def.event}
            <div>Guests: {countInside('partying')}/{def.event.maxGuests}</div>
        {/if}
        {#if def.consumes && def.produces}
            <div>
                {def.consumes.amount} {ITEM_TYPES[def.consumes.item].name} -> {def.produces.amount}
                {ITEM_TYPES[def.produces.item].name}
            </div>
        {/if}
        {#if def.grows}
            <div>{game.isRipe(blockId) ? 'Ready to collect' : `Growing: ${Math.floor(block.progress * 100)}%`}</div>
            <div>Yield: {game.yieldOf(blockId)} {ITEM_TYPES[def.grows.item].name}</div>
        {/if}
        {#each game.activeSynergies(blockId) as syn}
            <div>Near {syn.count} {BLOCK_TYPES[syn.near].name}: x{(syn.mult ** syn.count).toFixed(2)}</div>
        {/each}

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

    .problem {
        color: red;
    }

    .block-info button {
        font-family: monospace;
    }
</style>
