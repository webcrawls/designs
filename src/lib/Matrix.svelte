<script lang="ts">
    /* A matrix-style animation running in the browser window.
     *
     * Layers, back to front:
     *   1. Gradient background (CSS, derived from mainColour)
     *   2. Static background text: the whole grid as one dimmed <pre>
     *   3. Twinkles: a small pool of cells that fade in and out
     *   4. Trails: one element per trail, holding only its own cells
     *
     * Every glyph comes from hash2(x, y), so a cell shows the same character
     * whichever layer draws it, and trails stay fixed to the grid as they fall.
     */

    import { onMount, untrack } from "svelte";

    type TextStyle = "basic" | "binary" | "magic";
    type Trail = { id: number; x: number; head: number };
    type Twinkle = { x: number; y: number; delay: number };

    /* ---- User settings (to be driven by the Sidebar later) ---- */

    let textStyle = $state<TextStyle>("magic");
    let mainColour = $state("#00ff41"); // any CSS colour; gradient + head colour derive from it
    let fontSize = $state(16); // px
    let lineHeight = $state(1.1); // multiple of fontSize
    let tickSpeed = $state(50); // ms per step
    let trailLength = $state(12); // cells, including the head
    let spawnCount = $state(5); // spawn rolls per tick
    let spawnChance = $state(0.99); // probability that each roll spawns a trail
    let backgroundOpacity = $state(0.08); // opacity of the static text layer
    let twinkleCount = $state(30); // cells twinkling at any one time
    let twinkleDuration = $state(4000); // ms for one fade in + out

    const MAGIC_CHARACTERS = "!\"#$%&*+-/<=>@?";
    const HASH_SEED = 69420;
    const PROBE_LENGTH = 64; // measure many glyphs at once for sub-pixel accuracy

    /* ---- Deterministic characters ---- */

    const fmix32 = (h: number) => {
        h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
        h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
        return (h ^ (h >>> 16)) >>> 0;
    };

    const hash2 = (x: number, y: number, seed = 0) =>
        fmix32(seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1));

    const charAt = (x: number, y: number): string => {
        switch (textStyle) {
            case "basic":
                return "a";
            case "binary":
                return String(hash2(x, y, HASH_SEED) & 1);
            case "magic":
                return MAGIC_CHARACTERS[hash2(x, y, HASH_SEED) % MAGIC_CHARACTERS.length];
        }
    };

    /* ---- Grid measurement ---- */

    let probeEl = $state<HTMLElement>();
    let screenWidth = $state(0);
    let screenHeight = $state(0);
    let cellWidth = $state(0);

    const cellHeight = $derived(Math.ceil(fontSize * lineHeight));
    const cols = $derived(cellWidth > 0 ? Math.ceil(screenWidth / cellWidth) : 0);
    const rows = $derived(cellHeight > 0 ? Math.ceil(screenHeight / cellHeight) : 0);

    const measure = () => {
        if (!probeEl) return;
        cellWidth = probeEl.getBoundingClientRect().width / PROBE_LENGTH;
    };

    // Re-measure whenever the font size changes (effects run after the DOM updates).
    $effect(() => {
        fontSize;
        measure();
    });

    /* ---- Background text ---- */

    const backgroundText = $derived.by(() => {
        const lines: string[] = [];
        for (let y = 0; y < rows; y++) {
            let line = "";
            for (let x = 0; x < cols; x++) line += charAt(x, y);
            lines.push(line);
        }
        return lines.join("\n");
    });

    /* ---- Trails ---- */

    let trails = $state.raw<Trail[]>([]);
    let nextTrailId = 0;

    const randomInt = (max: number) => Math.floor(Math.random() * max); // [0, max)

    const step = () => {
        const next = trails
            .map((trail) => ({ ...trail, head: trail.head + 1 }))
            // Keep a trail until its last cell has fallen past the bottom row.
            .filter((trail) => trail.head - trailLength + 1 < rows);

        for (let i = 0; i < spawnCount; i++) {
            if (cols > 0 && Math.random() < spawnChance) {
                next.push({ id: nextTrailId++, x: randomInt(cols), head: 0 });
            }
        }

        trails = next;
    };

    // Characters above the head, top to bottom (the head is rendered separately).
    const trailBody = (trail: Trail) => {
        const chars: string[] = [];
        for (let y = trail.head - trailLength + 1; y < trail.head; y++) {
            chars.push(charAt(trail.x, y));
        }
        return chars.join("\n");
    };

    /* ---- Twinkles ---- */

    let twinkles = $state<Twinkle[]>([]);

    const randomCell = () => ({ x: randomInt(cols), y: randomInt(rows) });

    // Rebuild the pool when the grid or the count changes. Negative delays
    // stagger the animations so they don't all pulse together.
    $effect(() => {
        if (cols === 0 || rows === 0) {
            twinkles = [];
            return;
        }
        const duration = untrack(() => twinkleDuration);
        twinkles = Array.from({ length: twinkleCount }, () => ({
            ...randomCell(),
            delay: -Math.random() * duration,
        }));
    });

    // Called at the end of each fade cycle (while invisible): jump to a new cell.
    const moveTwinkle = (i: number) => {
        twinkles[i] = { ...randomCell(), delay: twinkles[i].delay };
    };

    /* ---- Loop ---- */

    let timer: ReturnType<typeof setTimeout> | undefined;

    const loop = () => {
        step();
        timer = setTimeout(loop, tickSpeed); // reads tickSpeed each time, so changes apply live
    };

    onMount(() => {
        document.fonts?.ready.then(measure);
        loop();
        return () => clearTimeout(timer);
    });
</script>

<main
    bind:clientWidth={screenWidth}
    bind:clientHeight={screenHeight}
    style:--main={mainColour}
    style:--font-size="{fontSize}px"
    style:--cell-h="{cellHeight}px"
    style:--background-opacity={backgroundOpacity}
    style:--twinkle-duration="{twinkleDuration}ms"
>
    <span class="grid-text probe" bind:this={probeEl} aria-hidden="true">{"0".repeat(PROBE_LENGTH)}</span>

    <pre class="grid-text background" aria-hidden="true">{backgroundText}</pre>

    {#each twinkles as twinkle, i}
        <span
            class="grid-text twinkle"
            style:transform="translate({twinkle.x * cellWidth}px, {twinkle.y * cellHeight}px)"
            style:animation-delay="{twinkle.delay}ms"
            onanimationiteration={() => moveTwinkle(i)}
            aria-hidden="true">{charAt(twinkle.x, twinkle.y)}</span>
    {/each}

    {#each trails as trail (trail.id)}
        <div
            class="grid-text trail"
            style:transform="translate({trail.x * cellWidth}px, {(trail.head - trailLength + 1) * cellHeight}px)"
        >
            <span class="trail-body">{trailBody(trail)}</span>
            <span class="trail-head">{charAt(trail.x, trail.head)}</span>
        </div>
    {/each}
</main>

<style>
    main {
        position: relative;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        overflow: hidden;

        color: var(--main);
        /* background: radial-gradient(
            ellipse at 50% 0%,
            color-mix(in srgb, var(--main) 18%, black),
            black 75%
        ); */
        background: linear-gradient(
            180deg,
            black,
            black 50%,
            rgb(0, 63, 0)
        )
    }

    /* Shared by everything placed on the grid, so they all line up. */
    .grid-text {
        position: absolute;
        top: 0;
        left: 0;
        margin: 0;
        padding: 0;

        font-family: monospace;
        font-size: var(--font-size);
        line-height: var(--cell-h);
        letter-spacing: 0;
        white-space: pre;
    }

    .probe {
        visibility: hidden;
        pointer-events: none;
    }

    .background {
        opacity: var(--background-opacity);
    }

    .twinkle {
        opacity: 0;
        animation: twinkle var(--twinkle-duration) ease-in-out infinite;
        /* text-shadow: 0 0 calc(var(--font-size) / 2) var(--main); */
    }

    @keyframes twinkle {
        0%,
        100% {
            opacity: 0;
        }
        50% {
            opacity: 0.7;
        }
    }

    .trail-body,
    .trail-head {
        display: block;
    }

    /* Fade from transparent at the tail to full colour just above the head. */
    .trail-body {
        mask-image: linear-gradient(to bottom, transparent, black);
    }

    .trail-head {
        /* color: color-mix(in srgb, var(--main) 30%, white); */
        /* text-shadow: 0 0 calc(var(--font-size) / 2) var(--main); */
    }

    @media (prefers-reduced-motion: reduce) {
        .twinkle {
            animation: none;
        }
    }
</style>
