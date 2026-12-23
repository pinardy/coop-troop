import { useEffect, useState } from "react";

// Installing the app, as Cluck & Cover does it.

/** The browser's offer to install the app, held until the player asks for it. */
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}

/** A function that opens the browser's install prompt, once the browser has offered one. */
export function useInstallPrompt(): (() => void) | undefined {
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const offered = (e: Event) => {
      e.preventDefault();
      setOffer(e as InstallEvent);
    };
    const installed = () => setOffer(null);
    window.addEventListener("beforeinstallprompt", offered);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", offered);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return offer ? () => void offer.prompt() : undefined;
}
