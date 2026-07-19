/** Generate the established four-digit-range Kitty notification identifier. */
export function generateKittyNotificationId(
  random: () => number = Math.random,
): number {
  return Math.floor(random() * 10000)
}
