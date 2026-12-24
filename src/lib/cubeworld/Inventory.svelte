<script lang="ts">
    // Small boxes, one per item. An item shows up once the first one is made. Hover one to sell it.
    import { ITEM_TYPES, type ItemType } from './items'
    import type { Game } from './game.svelte'

    let { game }: { game: Game } = $props()

    const AMOUNTS = [1, 10, 100]

    /** the sell button being hovered */
    let hovered = $state<number | 'all' | null>(null)

    // in ITEM_TYPES order, so boxes don't depend on what was made first
    let found = $derived((Object.keys(ITEM_TYPES) as ItemType[]).filter((item) => game.items[item] !== undefined))
</script>

<div class="inventory">
    {#each found as item (item)}
        {@const def = ITEM_TYPES[item]}
        {@const count = game.count(item)}
        {@const selling = hovered === 'all' ? count : (hovered ?? 0)}
        <div class="item">
            {def.icon}
            <span class="count">{count}</span>

            <!-- the wrapper's padding bridges the gap, so moving onto the menu keeps it open -->
            <div class="menu-wrapper">
                <div class="menu">
                    <div>{def.name}: {count}</div>
                    {#if selling > 0 && selling <= count}
                        <div>+{selling * def.price} coins</div>
                    {:else}
                        <div>{def.price} coins each</div>
                    {/if}
                    <!-- also cleared here: a button that gets disabled under the cursor doesn't report leaving -->
                    <div class="buttons" role="group" onmouseleave={() => (hovered = null)}>
                        {#each AMOUNTS as n}
                            <button
                                disabled={count < n}
                                onmouseenter={() => (hovered = n)}
                                onmouseleave={() => (hovered = null)}
                                onclick={() => game.sellItem(item, n)}>x{n}</button
                            >
                        {/each}
                        <button
                            disabled={count === 0}
                            onmouseenter={() => (hovered = 'all')}
                            onmouseleave={() => (hovered = null)}
                            onclick={() => game.sellItem(item, count)}>all</button
                        >
                    </div>
                </div>
            </div>
        </div>
    {/each}
</div>

<style>
    .inventory {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        min-height: 40px; /* so the shop doesn't jump when the first item appears */
        color: black;
        font-family: monospace;
    }

    .item {
        position: relative;
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border: 3px groove black;
        background: white;
        cursor: default;
    }

    .count {
        position: absolute;
        right: 1px;
        bottom: 0;
        font-size: 9px;
    }

    .menu-wrapper {
        position: absolute;
        top: 100%;
        left: -3px; /* line up with the box's border */
        z-index: 10;
        padding-top: 4px;
        display: none;
    }

    .item:hover .menu-wrapper {
        display: block;
    }

    .menu {
        padding: 0.25rem 0.5rem;
        border: 4px groove black;
        background: white;
        white-space: nowrap;
    }

    .buttons {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 2px;
        margin-top: 0.25rem;
    }

    .buttons button {
        font-family: monospace;
    }
</style>
