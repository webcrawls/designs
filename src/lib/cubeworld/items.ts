export type ItemType = 'wheat' | 'ore' | 'ingot'

export type ItemDef = {
    name: string
    /** text stand-in until there's art */
    icon: string
    /** coins per item when sold */
    price: number
}

export const ITEM_TYPES: Record<ItemType, ItemDef> = {
    wheat: { name: 'Wheat', icon: 'W', price: 5 },
    ore: { name: 'Ore', icon: 'O', price: 10 },
    ingot: { name: 'Ingot', icon: 'I', price: 30 }
}

/** an amount of one item, e.g. what a recipe makes or uses */
export type ItemStack = { item: ItemType; amount: number }
