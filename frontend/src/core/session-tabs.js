export function registrarSesionPestana({
  tabId,
  userId,
  onSessionReplaced,
  createChannel
}) {
  if (!Number.isSafeInteger(userId) || userId < 1) return () => {};
  const channelFactory = createChannel ||
    (typeof BroadcastChannel === "function" ? (name) => new BroadcastChannel(name) : null);
  if (!channelFactory) return () => {};

  const channel = channelFactory("fisioclara-session");
  channel.addEventListener("message", (event) => {
    if (
      event.data?.type !== "active-tab" ||
      event.data.tabId === tabId ||
      event.data.userId !== userId
    ) return;
    onSessionReplaced();
  });
  channel.postMessage({ type: "active-tab", tabId, userId });
  return () => channel.close();
}
