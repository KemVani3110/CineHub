"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Download, Share } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type InstallPrompt = Event & {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
};

const InstallContext = createContext<{ installed: boolean; install: () => void }>({
  installed: false,
  install: () => undefined,
});

export function MobileInstall({ children }: { children: React.ReactNode }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const updateMode = () => setInstalled(standalone.matches || Boolean(
      (navigator as Navigator & { standalone?: boolean }).standalone,
    ));
    const savePrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const finish = () => {
      setInstalled(true);
      setPrompt(null);
      setShowHelp(false);
    };
    updateMode();
    standalone.addEventListener("change", updateMode);
    window.addEventListener("beforeinstallprompt", savePrompt);
    window.addEventListener("appinstalled", finish);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/mobile-sw.js", { scope: "/mobile" }).catch(() => undefined);
    }
    return () => {
      standalone.removeEventListener("change", updateMode);
      window.removeEventListener("beforeinstallprompt", savePrompt);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);

  function install() {
    if (!prompt) {
      setShowHelp(true);
      return;
    }
    setPrompt(null);
    void prompt.prompt().then(({ outcome }) => {
      if (outcome === "accepted") setInstalled(true);
    }).catch(() => setShowHelp(true));
  }

  return (
    <InstallContext.Provider value={{ installed, install }}>
      {children}
      <Dialog open={showHelp} onOpenChange={setShowHelp}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Install CineHub</DialogTitle>
            <DialogDescription>Open CineHub from your home screen.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <p><strong className="text-foreground">iPhone</strong> · In Safari, tap <Share aria-label="Share" className="inline size-4" />, choose Add to Home Screen, then turn on Open as Web App if offered.</p>
            <p><strong className="text-foreground">Android</strong> · In Chrome, open the menu and choose Install app or Add to Home screen.</p>
          </div>
        </DialogContent>
      </Dialog>
    </InstallContext.Provider>
  );
}

export function InstallButton({ compact = false }: { compact?: boolean }) {
  const { installed, install } = useContext(InstallContext);
  if (installed) return null;
  return (
    <button className={compact ? "cine-mobile-icon" : "cine-mobile-row"} onClick={install} type="button" aria-label="Install CineHub">
      <Download aria-hidden="true" size={19} />
      {!compact && <span>Install CineHub</span>}
    </button>
  );
}
