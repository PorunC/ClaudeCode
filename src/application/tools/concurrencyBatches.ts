/** A consecutive group of tool calls sharing the same execution policy. */
export type ConcurrentBatch<Item> = {
  isConcurrencySafe: boolean
  items: Item[]
}

/**
 * Group consecutive concurrency-safe items so they can run together while
 * keeping every unsafe item in its own exclusive batch.
 */
export function partitionConcurrentBatches<Item>(
  items: readonly Item[],
  isConcurrencySafe: (item: Item) => boolean,
): ConcurrentBatch<Item>[] {
  return items.reduce((batches: ConcurrentBatch<Item>[], item) => {
    const safe = isConcurrencySafe(item)
    if (safe && batches[batches.length - 1]?.isConcurrencySafe) {
      batches[batches.length - 1]!.items.push(item)
    } else {
      batches.push({ isConcurrencySafe: safe, items: [item] })
    }
    return batches
  }, [])
}
