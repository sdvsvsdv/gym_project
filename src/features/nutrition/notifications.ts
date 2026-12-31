export type NotificationSupport = 'unsupported' | NotificationPermission;

/** iPhone browsers only have notifications once the app is on the home screen. */
export const notificationSupport = (): NotificationSupport =>
  'Notification' in window ? Notification.permission : 'unsupported';

/** Only ever called from a tap. */
export async function askForNotifications(): Promise<NotificationSupport> {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}

interface Message {
  title: string;
  body: string;
  tag: string;
}

/**
 * Shows a notification if `claim` allows it. Prefers the service worker, the only way that works on Android.
 * The page's own notification is for browsers without one, such as the dev server.
 */
export async function notify({ title, body, tag }: Message, claim: () => Promise<boolean>): Promise<void> {
  if (notificationSupport() !== 'granted') return;
  const base = import.meta.env.BASE_URL;
  const options: NotificationOptions = {
    body,
    tag,
    icon: `${base}icons/icon-192.png`,
    lang: 'ar',
    dir: 'rtl',
    data: { url: `${base}#/nutrition` },
  };
  const registration = await navigator.serviceWorker?.getRegistration();
  if (!(await claim())) return;
  if (registration?.active) await registration.showNotification(title, options);
  else new Notification(title, options);
}
