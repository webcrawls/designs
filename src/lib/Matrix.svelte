<script lang="ts">
    /* A matrix-style animation running in the browser window. */

    import { browser } from "$app/env";
    import { redirect } from "@sveltejs/kit";
    import { onDestroy, onMount } from "svelte";

    let mainEl: HTMLElement = null;

    let cellWidth = $state(0);
    let cellHeight = $state(16);
    let screenWidth = $state(0);
    let screenHeight = $state(0);

    let horizontalCells = $derived(screenWidth / cellWidth)
    let verticalCells = $derived(screenHeight / cellHeight)

    const getFontWidth = () => {
        const probe = document.createElement("span");
        probe.textContent = "0";
        mainEl.appendChild(probe);
        let rect = probe.getBoundingClientRect(); // ~9.6 at 16px
        cellWidth = rect.width
        cellHeight = rect.height
        probe.remove();
    };

    let dimensions = $derived({
            x: screenWidth / cellWidth,
            y: screenHeight / cellHeight,
    });

    $inspect(dimensions);

    // const cellWidth = 16;
    // const cellHeight = 16;

    // /* User settings */
    // const textRenderStyle: "basic" | "binary" | "magic" = "magic"
    // const tickSpeed = 50;
    // const trailProbability = 0.1;

    // const MAGIC_CHARACTERS = "!\"#$%&*+-/<=>@?"

    let hCells = $state(0);
    let vCells = $state(0);
    // let tick = $state(0);
    // let tickHandle = $state(null);

    // let trails = $state([[0, 0]])

    const matrix = () => {
        if (!browser) return;

        return {
            start: () => {},
            stop: () => {},
            dimensions: () => {
                return;
            },
        };
    };

    onMount(() => {
        if (!browser) return;


        screenWidth = window.innerWidth;
        screenHeight = window.innerHeight;
        getFontWidth();
        // let vpWidth = window.innerWidth;
        // let vpHeight = window.innerHeight;

        // hCells = Math.ceil(vpWidth / cellWidth);
        // vCells = Math.ceil(vpHeight / cellHeight);

        // requestAnimationFrame(doTick);
    });

    onDestroy(() => {
        if (!browser) return;
    });
    // const doTick = () => {
    //     tick += 1;

    //     trails = trails.map((item) => {
    //         let x = item[0]
    //         let y = item[1]

    //         y += 1

    //         return [x, y]
    //     })

    //     trails = trails.filter(item => item[1] - 3 <= vCells)

    //     if (Math.random() < trailProbability) {
    //         trails = [...trails, [randomIntRange(0, hCells), 0]]
    //     }

    //     // Commenting this speeds up dev tools significantly - logging is laggy!
    //     // console.log({trails})

    //     setTimeout(() => {
    //         tickHandle = requestAnimationFrame(doTick);
    //     }, tickSpeed);
    // };

    // const randomIntRange = (min: number, max: number) =>
    //     Math.floor(Math.random() * (max - min + 1)) + min;

    // const numberWithinRange = (number: number, center: number, range: number) =>
    //     center - range < number && number < center + range;

    // const getCellOpacity = (x, y) => {
    //     for (const trail of trails) {
    //         const trailX = trail[0]
    //         const trailY = trail[1]

    //         if (trailX === x) {
    //             if (trailY === y) {
    //                 return 1.0
    //             } else if (trailY === y + 1) {
    //                 return 0.8
    //             } else if (trailY === y + 2) {
    //                 return 0.7
    //             } else if (trailY === y + 3) {
    //                 return 0.6
    //             } else if (trailY === y + 4) {
    //                 return 0.5
    //             } else if (trailY === y + 5) {
    //                 return 0.4
    //             } else if (trailY === y + 6) {
    //                 return 0.3
    //             }

    //         }
    //     }

    //     return 0.0
    // }

    // const fmix32 = (h: number) => {
    //     h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    //     h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    //     return (h ^ (h >>> 16)) >>> 0;
    // };

    // const hash2 = (x: number, y: number, seed = 0) =>
    //     fmix32(seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1));

    // const HASH_SEED = 69420

    // const getCellBit = (x: number, y: number) => hash2(x, y, HASH_SEED) & 1

    // const getCellMagic = (x: number, y: number) =>
    //     MAGIC_CHARACTERS[hash2(x, y, HASH_SEED) % MAGIC_CHARACTERS.length]

    // const getCellChar = (x: number, y: number) => {
    //     if (textRenderStyle === "basic") {
    //         return 'a'
    //     } else if (textRenderStyle === "binary") {
    //         return getCellBit(x, y)
    //     } else if (textRenderStyle === "magic") {
    //         return getCellMagic(x, y)
    //     }
    // }
</script>

<main bind:this={mainEl}>
    <!-- {#each { length: vCells } as _, y}
        {#each { length: hCells } as _, x}
            <p class="cell" style="--cell-y: {y}; --cell-x: {x}; --cell-opacity: {getCellOpacity(x, y)};">{getCellChar(x, y)}</p>
        {/each}
    {/each} -->

    <div class="background-layer">
        {#each { length: 30} as _, i}
        {/each}
        <pre>{#each { length: verticalCells } as _, i}{"*".repeat(horizontalCells)}<br/>{/each}</pre>
    </div>
</main>

<style>
    main {
        background-color: black;
        color: white;
        font-family: monospace;

        width: 100%;
        height: 100%;

        margin: 0;
        padding: 0;
        position: relative;

        width: 100%;
        height: 100%;
        font-size: 16px;
    }

    pre {
        font-size: 16px;
        line-height: 1;
        letter-spacing: 0;
        font-family: monospace;
        margin: 0;
        padding: 0;
    }

    .cell {
        position: absolute;
        opacity: var(--cell-opacity);

        left: calc(16px * var(--cell-x));
        top: calc(16px * var(--cell-y));
    }

    p {
        margin: 0;
        padding: 0;
    }

    p {
        height: 16px;
        width: 16px;
    }
</style>
