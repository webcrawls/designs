<script lang="ts">
    import { browser } from "$app/env";
    import { onDestroy, onMount } from "svelte";

    const cellWidth = 16;
    const cellHeight = 16;
    const tickSpeed = 30;

    let hCells = $state(0);
    let vCells = $state(0);
    let tick = $state(0);
    let tickHandle = $state(null);

    let trails = $state([[0, 0]])

    const doTick = () => {
        tick += 1;
        
        trails = trails.map((item) => {
            let x = item[0]
            let y = item[1]

            y += 1

            if (y > vCells) {
                y = 0
            }

            return [x, y]
        })

        /* If random 10% of the time, add a trail; [random int between 0 and hCells, 0] */
        if (Math.random() < 0.1) {
            trails = [...trails, [randomIntRange(0, hCells), 0]]
        }



        setTimeout(() => {
            tickHandle = requestAnimationFrame(doTick);
        }, tickSpeed);
    };

    const randomIntRange = (min: number, max: number) =>
        Math.floor(Math.random() * (max - min + 1)) + min;

    const numberWithinRange = (number: number, center: number, range: number) =>
        center - range < number && number < center + range;

    const getCellOpacity = (x, y) => {
        for (const trail of trails) {
            const trailX = trail[0]
            const trailY = trail[1]

            if (trailX === x) {
                if (trailY === y) {
                    return 1.0                    
                }

                if (numberWithinRange(y, trailY, 2)) {
                    return 0.8
                } else if (numberWithinRange(y, trailY, 3)) {
                    return 0.6
                } else if (numberWithinRange(y, trailY, 4)) {
                    return 0.4
                }


            }
        }

        return 0.0
    }

    onMount(() => {
        if (!browser) return;

        let vpWidth = window.innerWidth;
        let vpHeight = window.innerHeight;

        hCells = vpWidth / cellWidth;
        vCells = vpHeight / cellHeight;

        requestAnimationFrame(doTick);
    });

    onDestroy(() => {
        if (!browser) return;

        cancelAnimationFrame(tickHandle);
    });
</script>

<main>
    {#each { length: vCells } as _, y}
        {#each { length: hCells } as _, x}
            <p class="cell" style="--cell-y: {y}; --cell-x: {x}; --cell-opacity: {getCellOpacity(x, y)};">a</p>
        {/each}
    {/each}
</main>

<style>
    :global(body) {
        background-color: black;
        color: white;
        font-family: monospace;
        font-size: 16px;

        width: 100%;
        height: 100%;

        margin: 0;
        padding: 0;
    }

    main {
        position: relative;

        width: 100%;
        height: 100%;
    }

    .cell {
        position: absolute;
        opacity: var(--cell-opacity);

        left: calc(16px * var(--cell-x));
        top: calc(16px * var(--cell-y));
    }

    p,
    :global(body) {
        margin: 0;
        padding: 0;
    }

    p {
        height: 16px;
        width: 16px;
    }
</style>
