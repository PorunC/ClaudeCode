export type CancelAsyncMessageResult = Readonly<{
  cancelled: boolean
}>

export type CancelAsyncMessageDependencies<Item> = Readonly<{
  removeMatching(predicate: (item: Item) => boolean): readonly Item[]
}>

export type AsyncMessageQueueItem = Readonly<{
  uuid?: string
}>

/** Create the use case that removes every queued copy of an async message. */
export function createCancelAsyncMessageUseCase<
  Item extends AsyncMessageQueueItem,
>(
  dependencies: CancelAsyncMessageDependencies<Item>,
): (messageUuid: string) => CancelAsyncMessageResult {
  return messageUuid => ({
    cancelled:
      dependencies.removeMatching(item => item.uuid === messageUuid).length > 0,
  })
}
