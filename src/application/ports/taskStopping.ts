export type StopTaskResult = {
  taskId: string
  taskType: string
  command: string | undefined
}

export type StopTask<Context> = (
  taskId: string,
  context: Context,
) => Promise<StopTaskResult>
